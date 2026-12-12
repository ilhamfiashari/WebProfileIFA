import { Injectable, Logger } from '@nestjs/common';
import { join } from 'path';
import { extractXlsxDocument } from './extractors/xlsx-extractor';
import {
  fetchGoogleDocsText,
  fetchGoogleSheetsXlsx,
  fetchGoogleSlidesText,
} from './google-fetch';

/**
 * The ONLY file in this backend that ever touches `llamaindex`,
 * `@llamaindex/google`, `@llamaindex/groq`, or `@llamaindex/readers`. All
 * are pure-ESM packages ("type": "module") while this project compiles to
 * CommonJS (tsconfig `module`/`moduleResolution` are "NodeNext", but
 * `package.json` has no `"type": "module"`, so emitted `.js` uses
 * `require`). A static `import ... from "llamaindex"` would compile to a
 * `require()` call that throws `ERR_REQUIRE_ESM` at runtime. Every touch
 * point therefore goes through `await import(...)`, loaded once per process
 * and memoized — see getModules()/getIndex() below. No other file in
 * src/quality-chatbot/ should ever import these packages, static or
 * dynamic.
 */

const QUALITY_INDEX_PERSIST_DIR = join(
  process.cwd(),
  'uploads',
  'quality-index',
);

const DEFAULT_LLM_MODEL = 'gemini-2.5-flash';
// Groq's own package default (llama-3.3-70b-versatile) applies when this
// isn't forced — only used to document the behavior, never passed
// explicitly, so an admin who picks a different model there isn't silently
// overridden by a stale constant here.
export type LlmProvider = 'gemini' | 'groq';

/** Metadata values are typed loosely (`Record<string, any>`) — this pulls
 * out a string safely instead of risking `String(someObject)` collapsing to
 * "[object Object]". */
function metadataString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** PDFs exported from Word with accessibility tags embed each image's alt
 * text inline, wrapped in `<!-- Start of picture text -->...<!-- End of
 * picture text -->` markers — usually meaningless glyph/OCR noise, not real
 * prose — and Word's soft line breaks come through as literal `<br>`
 * strings rather than real newlines. Both leak into `unpdf`'s (and
 * mammoth's) text output verbatim; stripped here so citations read as
 * prose instead of markup soup, and so Mode 2's LLM context isn't polluted
 * with the same noise. */
function cleanExtractedText(text: string): string {
  return text
    .replace(
      /<!--\s*Start of picture text\s*-->[\s\S]*?<!--\s*End of picture text\s*-->/gi,
      '',
    )
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function loadModules() {
  const [llamaindex, google, groq, pdfReader, docxReader, markdownReader] =
    await Promise.all([
      import('llamaindex'),
      import('@llamaindex/google'),
      import('@llamaindex/groq'),
      import('@llamaindex/readers/pdf'),
      import('@llamaindex/readers/docx'),
      import('@llamaindex/readers/markdown'),
    ]);
  return { llamaindex, google, groq, pdfReader, docxReader, markdownReader };
}

type LoadedModules = Awaited<ReturnType<typeof loadModules>>;

export type QualitySourceType =
  | 'pdf'
  | 'docx'
  | 'xlsx'
  | 'md'
  | 'google_docs'
  | 'google_sheets'
  | 'google_slides';

export type IndexedResult = {
  chunkCount: number;
  pageCount: number | null;
};

export type RetrievedChunk = {
  documentId: string;
  title: string;
  content: string;
  score: number;
};

/** Given the distinct document ids found among a batch of retrieved nodes,
 * returns the subset that's still allowed to be shown — lets the caller
 * (QualityChatService, which has Prisma) enforce "published" without this
 * file ever depending on Prisma itself. */
export type PublishedFilter = (documentIds: string[]) => Promise<Set<string>>;

@Injectable()
export class QualityIndexService {
  private readonly logger = new Logger(QualityIndexService.name);
  private modulesPromise: Promise<LoadedModules> | null = null;
  // Type comes from the dynamically-imported module itself — no static
  // import of VectorStoreIndex's class is needed to name this type.
  private indexPromise: Promise<
    Awaited<ReturnType<LoadedModules['llamaindex']['VectorStoreIndex']['init']>>
  > | null = null;

  private async getModules(): Promise<LoadedModules> {
    if (!this.modulesPromise) this.modulesPromise = loadModules();
    return this.modulesPromise;
  }

  private async getIndex() {
    if (!this.indexPromise) this.indexPromise = this.loadIndex();
    return this.indexPromise;
  }

  private async loadIndex() {
    const { llamaindex } = await this.getModules();
    const storageContext = await llamaindex.storageContextFromDefaults({
      persistDir: QUALITY_INDEX_PERSIST_DIR,
    });
    // `nodes: []` is required (not just permitted) on a brand-new, empty
    // persistDir — VectorStoreIndex.init() throws "Cannot initialize
    // VectorStoreIndex without nodes or indexStruct" otherwise, since there's
    // no indexStruct yet for it to load. Verified at runtime that passing it
    // on every load (not just the first) is harmless once real data exists
    // too — an empty nodes array just means "nothing new to add this call".
    return llamaindex.VectorStoreIndex.init({ storageContext, nodes: [] });
  }

  /** Must run before any operation that embeds text (indexing or
   * retrieval/query) — LlamaIndex reads `Settings.embedModel` as a global,
   * not as a per-call parameter. Constructing it never calls the network by
   * itself, so this is cheap to call at the top of every public method. */
  private async setEmbedModel(apiKey: string): Promise<void> {
    const { llamaindex, google } = await this.getModules();
    // @llamaindex/google@0.4.0's GeminiEmbedding defaults to "embedding-001"
    // when no model is given — Google retired that model (and
    // text-embedding-004) from the v1beta embedContent endpoint in Feb
    // 2026, so the default now 404s. gemini-embedding-001 is the current
    // replacement; the installed package's GEMINI_EMBEDDING_MODEL enum
    // predates it, so this goes through `unknown` the same way the Gemini
    // LLM's free-text model field does.
    llamaindex.Settings.embedModel = new google.GeminiEmbedding({
      apiKey,
      model: 'gemini-embedding-001' as unknown as InstanceType<
        typeof google.GeminiEmbedding
      >['model'],
    });
  }

  private async buildLlm(
    provider: LlmProvider,
    apiKey: string,
    model: string | null,
    params?: { temperature?: number; topP?: number; maxOutputTokens?: number },
  ) {
    const { google, groq } = await this.getModules();
    if (provider === 'groq') {
      // @llamaindex/groq's `Groq` class extends the OpenAI-compatible base
      // (Groq's API is OpenAI-compatible) — `model` there is typed as a
      // loose `string & {}` union, so unlike Gemini's enum this needs no
      // cast. Omitting `model` falls through to the package's own default
      // (llama-3.3-70b-versatile) rather than a locally duplicated constant.
      return new groq.Groq({
        apiKey,
        model: model || undefined,
        temperature: params?.temperature,
        topP: params?.topP,
        maxTokens: params?.maxOutputTokens,
      });
    }
    // The admin types a free-text model id (same convention as Perwalian's
    // settings panel) — the installed package's `model` field is typed as
    // its own GEMINI_MODEL enum, which only restricts the *known* values at
    // compile time; Google's API accepts any valid model string at runtime
    // regardless, so this is cast through `unknown` rather than widened.
    return new google.Gemini({
      apiKey,
      model: (model || DEFAULT_LLM_MODEL) as unknown as InstanceType<
        typeof google.Gemini
      >['model'],
      temperature: params?.temperature,
      topP: params?.topP,
      maxTokens: params?.maxOutputTokens,
    });
  }

  /** Extracts text for whatever source this document is, indexes it under
   * `documentId` (LlamaIndex's `Document.id_`), and reports how many nodes
   * (chunks) the default SentenceSplitter produced — this is the lifecycle
   * anchor: every insert/reindex/delete for this document uses the same
   * id_, so `deleteRefDoc(documentId)` is always a clean 1:1 operation. */
  async indexDocument(
    doc: {
      id: string;
      title: string;
      sourceType: QualitySourceType;
      sourceUrl: string | null;
    },
    fileBuffer: Buffer | null,
    apiKey: string,
  ): Promise<IndexedResult> {
    await this.setEmbedModel(apiKey);
    const { llamaindex, pdfReader, docxReader, markdownReader } =
      await this.getModules();
    const metadata = { qualityDocumentId: doc.id, title: doc.title };

    let document: InstanceType<typeof llamaindex.Document>;
    let pageCount: number | null = null;

    if (doc.sourceType === 'pdf') {
      if (!fileBuffer) throw new Error('File PDF tidak ditemukan.');
      const pages = await new pdfReader.PDFReader().loadDataAsContent(
        new Uint8Array(fileBuffer),
      );
      const text = cleanExtractedText(
        pages
          .map((page) => page.getContent(llamaindex.MetadataMode.NONE))
          .join('\n\n'),
      );
      pageCount = pages.length || null;
      document = new llamaindex.Document({ id_: doc.id, text, metadata });
    } else if (doc.sourceType === 'docx') {
      if (!fileBuffer) throw new Error('File Word tidak ditemukan.');
      const parts = await new docxReader.DocxReader().loadDataAsContent(
        new Uint8Array(fileBuffer),
      );
      const text = cleanExtractedText(
        parts
          .map((part) => part.getContent(llamaindex.MetadataMode.NONE))
          .join('\n\n'),
      );
      document = new llamaindex.Document({ id_: doc.id, text, metadata });
    } else if (doc.sourceType === 'md') {
      if (!fileBuffer) throw new Error('File Markdown tidak ditemukan.');
      const sections =
        await new markdownReader.MarkdownReader().loadDataAsContent(
          new Uint8Array(fileBuffer),
        );
      // A .md file converted from a Word-tagged PDF can carry the exact
      // same "<!-- Start/End of picture text -->"/<br> artifacts verbatim
      // in its source text, not just PDFReader's own output — this isn't
      // PDF-specific, so the same cleanup applies here too.
      const text = cleanExtractedText(
        sections
          .map((section) => section.getContent(llamaindex.MetadataMode.NONE))
          .join('\n\n'),
      );
      document = new llamaindex.Document({ id_: doc.id, text, metadata });
    } else if (doc.sourceType === 'xlsx') {
      if (!fileBuffer) throw new Error('File Excel tidak ditemukan.');
      const { document: xlsxDocument, sheetCount } = await extractXlsxDocument(
        fileBuffer,
        doc.id,
        doc.title,
        llamaindex.Document,
        { qualityDocumentId: doc.id },
      );
      document = xlsxDocument as InstanceType<typeof llamaindex.Document>;
      pageCount = sheetCount || null;
    } else if (doc.sourceType === 'google_docs') {
      if (!doc.sourceUrl)
        throw new Error('Dokumen tautan ini tidak punya URL tersimpan.');
      const text = cleanExtractedText(await fetchGoogleDocsText(doc.sourceUrl));
      document = new llamaindex.Document({ id_: doc.id, text, metadata });
    } else if (doc.sourceType === 'google_slides') {
      if (!doc.sourceUrl)
        throw new Error('Dokumen tautan ini tidak punya URL tersimpan.');
      const text = cleanExtractedText(
        await fetchGoogleSlidesText(doc.sourceUrl),
      );
      document = new llamaindex.Document({ id_: doc.id, text, metadata });
    } else if (doc.sourceType === 'google_sheets') {
      if (!doc.sourceUrl)
        throw new Error('Dokumen tautan ini tidak punya URL tersimpan.');
      const sheetBuffer = await fetchGoogleSheetsXlsx(doc.sourceUrl);
      const { document: xlsxDocument, sheetCount } = await extractXlsxDocument(
        sheetBuffer,
        doc.id,
        doc.title,
        llamaindex.Document,
        { qualityDocumentId: doc.id },
      );
      document = xlsxDocument as InstanceType<typeof llamaindex.Document>;
      pageCount = sheetCount || null;
    } else {
      throw new Error(
        `Jenis sumber tidak dikenal: ${doc.sourceType as string}`,
      );
    }

    const text = document.getContent(llamaindex.MetadataMode.NONE).trim();
    if (!text) {
      throw new Error('Tidak ada teks yang bisa diekstrak dari dokumen ini.');
    }

    const index = await this.getIndex();
    // Reindex calls removeDocument() first (see QualityDocumentService), so
    // insert() here is always adding fresh — never insert-on-top of a stale
    // copy, which would duplicate nodes under the same ref id.
    await index.insert(document);
    const refInfo = await index.docStore.getRefDocInfo(doc.id);
    return { chunkCount: refInfo?.nodeIds.length ?? 0, pageCount };
  }

  async removeDocument(documentId: string, apiKey: string): Promise<void> {
    await this.setEmbedModel(apiKey);
    const index = await this.getIndex();
    await index.deleteRefDoc(documentId);
  }

  /** Mode 1: raw retrieval, no generation. Overfetches by `extra` so the
   * caller's published-filter can drop some hits and still return a full
   * `topK`. */
  async retrieve(
    question: string,
    apiKey: string,
    topK: number,
    publishedFilter?: PublishedFilter,
    extra = 5,
  ): Promise<RetrievedChunk[]> {
    await this.setEmbedModel(apiKey);
    const { llamaindex } = await this.getModules();
    const index = await this.getIndex();
    const retriever = index.asRetriever({ similarityTopK: topK + extra });
    const nodes = await retriever.retrieve({ query: question });
    const filtered = await this.applyPublishedFilter(nodes, publishedFilter);
    return filtered.slice(0, topK).map((node) => ({
      documentId: metadataString(node.node.metadata?.qualityDocumentId),
      title: metadataString(node.node.metadata?.title),
      content: node.node.getContent(llamaindex.MetadataMode.NONE),
      score: node.score ?? 0,
    }));
  }

  /** Mode 2: retrieval + Gemini-generated answer. `systemPrompt` is woven
   * directly into the QA prompt template handed to the response
   * synthesizer, so it actually shapes the generated answer rather than
   * just riding along as extra query text. */
  async query(
    question: string,
    opts: {
      // Always the Gemini key — retrieval embeds via Gemini regardless of
      // which provider generates the answer (Groq has no embeddings API).
      embedApiKey: string;
      provider: LlmProvider;
      // The key for whichever provider is generating — Gemini's key again
      // when provider is "gemini", the Groq key when provider is "groq".
      llmApiKey: string;
      model: string | null;
      systemPrompt: string;
      topK: number;
      temperature?: number;
      topP?: number;
      maxOutputTokens?: number;
      publishedFilter?: PublishedFilter;
      extra?: number;
    },
  ): Promise<{ answer: string; sources: RetrievedChunk[] }> {
    await this.setEmbedModel(opts.embedApiKey);
    const { llamaindex } = await this.getModules();
    const index = await this.getIndex();
    const llm = await this.buildLlm(opts.provider, opts.llmApiKey, opts.model, {
      temperature: opts.temperature,
      topP: opts.topP,
      maxOutputTokens: opts.maxOutputTokens,
    });

    // PromptTemplate's `template` field is typed as a template-literal
    // pattern so a *statically written* template is checked for containing
    // `{context}`/`{query}`; ours is built from the admin's dynamic
    // systemPrompt, so that literal-pattern check can't apply here even
    // though the string itself does contain both placeholders at runtime.
    const qaTemplateText =
      `${opts.systemPrompt}\n\n` +
      'Informasi berikut adalah konteks dari dokumen penjaminan mutu:\n' +
      '---------------------\n{context}\n---------------------\n' +
      'Jawab pertanyaan HANYA berdasarkan konteks di atas, dengan format Markdown. ' +
      'Jika jawabannya tidak ada di konteks, katakan dengan jujur bahwa informasinya tidak tersedia — jangan mengarang jawaban.\n' +
      'Pertanyaan: {query}\nJawaban:';
    const qaTemplate = new llamaindex.PromptTemplate({
      templateVars: ['context', 'query'],
      template: qaTemplateText as `${string}{context}${string}{query}${string}`,
    });
    const responseSynthesizer = llamaindex.getResponseSynthesizer('compact', {
      llm,
      textQATemplate: qaTemplate,
    });

    const extra = opts.extra ?? 5;
    const publishedFilter = opts.publishedFilter;
    // Explicitly typed from asQueryEngine's own options (rather than left
    // to its own inference) so `nodes` below gets contextually typed as
    // real NodeWithScore[] instead of falling back to applyPublishedFilter's
    // generic constraint shape — no static import of BaseNodePostprocessor
    // needed for that, just this one type-only lookup.
    type QueryEngineOptions = NonNullable<
      Parameters<typeof index.asQueryEngine>[0]
    >;
    const nodePostprocessors: QueryEngineOptions['nodePostprocessors'] =
      publishedFilter
        ? [
            {
              postprocessNodes: async (nodes) =>
                this.applyPublishedFilter(nodes, publishedFilter),
            },
          ]
        : undefined;

    // `llm` isn't a top-level asQueryEngine option — it's already wired
    // into responseSynthesizer above, which is what actually drives
    // generation.
    const queryEngine = index.asQueryEngine({
      similarityTopK: opts.topK + extra,
      responseSynthesizer,
      nodePostprocessors,
    });
    const response = await queryEngine.query({ query: question });
    const sources: RetrievedChunk[] = (response.sourceNodes ?? [])
      .slice(0, opts.topK)
      .map((node) => ({
        documentId: metadataString(node.node.metadata?.qualityDocumentId),
        title: metadataString(node.node.metadata?.title),
        content: node.node.getContent(llamaindex.MetadataMode.NONE),
        score: node.score ?? 0,
      }));
    return { answer: response.toString().trim(), sources };
  }

  private async applyPublishedFilter<
    T extends { node: { metadata?: Record<string, unknown> } },
  >(nodes: T[], filter?: PublishedFilter): Promise<T[]> {
    if (!filter) return nodes;
    const ids = [
      ...new Set(
        nodes
          .map((node) => metadataString(node.node.metadata?.qualityDocumentId))
          .filter(Boolean),
      ),
    ];
    if (ids.length === 0) return nodes;
    const allowed = await filter(ids);
    return nodes.filter((node) =>
      allowed.has(metadataString(node.node.metadata?.qualityDocumentId)),
    );
  }
}
