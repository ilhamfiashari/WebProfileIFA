import { useId } from "react";
import styles from "./academic-banner.module.css";

/** Separate vector objects share one light source, baseline and perspective. */
export function AcademicIllustration({ tone = "violet" }: { tone?: "violet" | "blue" }) {
  const id = useId().replace(/:/g, "");
  const paint = (name: string) => `url(#${id}-${name})`;
  return (
    <svg viewBox="0 0 560 240" className={styles.illustration} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-calendar`} x2=".15" y2="1">
          <stop stopColor="var(--academic-calendar-light, #c4a4f6)" />
          <stop offset=".5" stopColor="var(--academic-calendar-mid, #9870df)" />
          <stop offset="1" stopColor="var(--academic-calendar-dark, #7153bd)" />
        </linearGradient>

        <linearGradient id={`${id}-blue`} x2=".2" y2="1">
          <stop stopColor="#8bcbff" />
          <stop offset=".45" stopColor="#5198f0" />
          <stop offset="1" stopColor="#3063ca" />
        </linearGradient>
        <linearGradient id={`${id}-violet`} x2=".15" y2="1">
          <stop stopColor="var(--academic-violet-light, #c4a4f6)" />
          <stop offset=".5" stopColor="var(--academic-violet-mid, #9870df)" />
          <stop offset="1" stopColor="var(--academic-violet-dark, #7153bd)" />
        </linearGradient>
        <linearGradient id={`${id}-paper`} x2="0" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#e0e6f6" />
        </linearGradient>
        <linearGradient id={`${id}-metal`} x2=".2" y2="1">
          <stop stopColor="#687b9d" />
          <stop offset=".45" stopColor="#394b69" />
          <stop offset="1" stopColor="#25344f" />
        </linearGradient>
        <linearGradient id={`${id}-base`} x2="0" y2="1">
          <stop stopColor="#e3eaf7" />
          <stop offset=".65" stopColor="#a3b4d0" />
          <stop offset="1" stopColor="#7283a2" />
        </linearGradient>
        <linearGradient id={`${id}-leaf`} x1="0" y1="0" x2="1" y2=".7">
          <stop stopColor="#b5e56e" />
          <stop offset=".45" stopColor="#78bf45" />
          <stop offset="1" stopColor="#3b8e38" />
        </linearGradient>
        <linearGradient id={`${id}-leaf-dark`} x2="1" y2=".7">
          <stop stopColor="#8dcd55" />
          <stop offset="1" stopColor="#357934" />
        </linearGradient>
        <linearGradient id={`${id}-pot`} x2="1" y2="0">
          <stop stopColor="#d4def0" />
          <stop offset=".35" stopColor="#fff" />
          <stop offset="1" stopColor="#bec9df" />
        </linearGradient>
        <linearGradient id={`${id}-screen`} x2="0" y2="1">
          <stop stopColor="#fbfdff" />
          <stop offset="1" stopColor="#dfecff" />
        </linearGradient>
        <linearGradient id={`${id}-yellow`} x2="1" y2="0">
          <stop stopColor="#f3b92c" />
          <stop offset=".5" stopColor="#ffe27b" />
          <stop offset="1" stopColor="#e6a827" />
        </linearGradient>
        <filter id={`${id}-shadow`} x="-30%" y="-30%" width="170%" height="180%">
          <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#6776a8" floodOpacity=".21" />
        </filter>
      </defs>
      <ellipse cx="290" cy="216" rx="244" ry="12" fill="#aabbe6" opacity=".15" />
      <g data-object="plant" className={styles.plant}>
        <g data-object="leaves" className={styles.leaves}>
          <path
            d="M169 139Q161 87 144 59M171 136Q179 78 194 31M172 129Q192 103 216 85"
            fill="none"
            stroke="#518e3c"
            strokeWidth="3"
          />
          <path
            d="M168 115C130 111 112 80 119 53C146 56 169 79 168 115Z"
            fill={paint("leaf-dark")}
          />
          <path d="M173 110C153 74 167 26 197 19C206 51 192 91 173 110Z" fill={paint("leaf")} />
          <path d="M175 122C178 91 205 69 226 73C224 98 199 119 175 122Z" fill={paint("leaf")} />
          <path d="M165 119C136 117 118 103 113 83C140 83 159 99 165 119Z" fill={paint("leaf")} />
          <path
            d="M170 106Q186 65 194 28M164 109Q144 79 123 58M181 115Q203 91 220 79"
            fill="none"
            stroke="#d1ed9e"
            strokeWidth="1.3"
            opacity=".55"
          />
        </g>
        <ellipse cx="171" cy="138" rx="28" ry="7" fill="#e8edfa" />
        <path d="M143 138L149 187Q171 197 192 187L199 138Z" fill={paint("pot")} />
        <ellipse cx="171" cy="138" rx="28" ry="6" fill="#fafcff" />
        <ellipse cx="171" cy="138" rx="23" ry="4" fill="#748263" />
        <path d="M149 144L153 184" stroke="#fff" strokeWidth="3" opacity=".6" />
      </g>
      <g data-object="book-bottom" className={styles.book} filter={paint("shadow")}>
        <path
          d="M32 181L129 174Q140 175 141 184L141 209L35 218Q21 217 20 204L20 194Q20 184 32 181Z"
          fill={paint("blue")}
        />
        <path d="M40 185L139 178L143 183L43 192Z" fill="#8ec4fa" />
        <path d="M46 192L138 185L138 205L46 213Z" fill={paint("paper")} />
        <path d="M49 197L135 190M49 202L135 195M49 207L135 200" stroke="#b5c7e6" strokeWidth="1" />
        <path
          d="M40 185Q29 190 32 203Q32 214 45 215"
          stroke="#acd6ff"
          strokeWidth="2"
          opacity=".6"
          fill="none"
        />
        <path d="M96 186L111 185L113 212L105 207L98 215Z" fill={paint("yellow")} />
      </g>
      <g data-object="book-top" className={styles.book} filter={paint("shadow")}>
        <path
          d="M47 151L138 147Q148 149 149 158L149 180L51 188Q38 187 36 174L36 164Q36 155 47 151Z"
          fill={paint("violet")}
        />
        <path d="M55 153L147 148L152 153L58 160Z" fill="var(--academic-book-top, #c4a5fa)" />
        <path d="M60 161L145 155L145 177L60 183Z" fill={paint("paper")} />
        <path
          d="M63 166L142 160M63 171L142 165M63 177L142 170"
          stroke="var(--academic-page-line, #d0c5e6)"
          strokeWidth="1"
        />
        <path
          d="M53 154Q44 159 47 172Q48 183 58 184"
          stroke="var(--academic-book-highlight, #d6baf8)"
          strokeWidth="2"
          opacity=".7"
          fill="none"
        />
        {tone === "blue" && (
          <g>
            <path d="M64 131L67 148Q86 157 108 147L110 128Z" fill="#34475c" />
            <path d="M40 124L82 112L129 124L87 138Z" fill="#263a50" />
            <path d="M43 124L87 136L126 125" fill="none" stroke="#5b728c" strokeWidth="1.5" />
            <path d="M85 123L118 127L119 153" fill="none" stroke="#edbb25" strokeWidth="2" />
            <path d="M115 151L122 151L125 166L113 166Z" fill="#f7c934" />
          </g>
        )}
      </g>
      <g data-object="laptop" className={styles.laptop} filter={paint("shadow")}>
        <path
          d="M243 44Q244 34 255 34L403 40Q414 41 412 53L397 177L226 169Z"
          fill={paint("metal")}
        />
        <path d="M250 45L400 50L386 163L237 157Z" fill="#c0d2ed" />
        <path d="M254 49L396 54L383 158L242 153Z" fill={paint("screen")} data-screen="backlight" />
        <circle cx="331" cy="42" r="1.8" fill="#283a58" />
        <g data-screen="content" transform="matrix(1 .036 -.12 1 254 49)">
          <path d="M0 0H142V16H0Z" fill={paint("blue")} />
          {[7, 15, 23].map((x) => (
            <circle key={x} cx={x} cy="7" r="2" fill="#fff" opacity=".85" />
          ))}
          {[25, 53, 81].map((y, i) => (
            <g data-course-row="" key={y}>
              <rect x="7" y={y} width="127" height="23" rx="4" fill="#fff" />
              {tone === "blue" ? (
                <g>
                  <circle cx="21" cy={y + 12} r="7" fill="#2797ed" />
                  <path
                    d={`M17 ${y + 12}l3 3 5-6`}
                    fill="none"
                    stroke="white"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                </g>
              ) : (
                <path
                  d={`M13 ${y + 8}l8-4 8 4-8 4Z M16 ${y + 10}v5q5 4 10 0v-5`}
                  fill="#7daceb"
                  stroke="#5990d9"
                  strokeWidth=".7"
                />
              )}
              <rect x="36" y={y + 6} width={58 - i * 7} height="4" rx="2" fill="#acc5ed" />
              <rect x="36" y={y + 14} width="38" height="3" rx="1.5" fill="#e1e9f7" />
              <circle
                cx="122"
                cy={y + 12}
                r="6"
                fill={i === 0 ? (tone === "blue" ? "#75b6f0" : "#8dca6d") : "#e1eafb"}
              />
              {i === 0 && (
                <path d={`M119 ${y + 12}l2 2 4-5`} fill="none" stroke="white" strokeWidth="1.5" />
              )}
            </g>
          ))}
        </g>
        <path
          d="M226 169L397 177L424 201Q427 206 415 210L195 200Q180 198 183 192Z"
          fill={paint("base")}
        />
        <path d="M226 175L389 182L406 195L207 186Z" fill="#899ab8" />
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            d={`M${224 - i * 5} ${178 + i * 3}l164 7`}
            stroke="#c2cde0"
            strokeWidth="1.5"
            strokeDasharray="6 2"
          />
        ))}
        <path
          d="M267 192L326 195L332 201L260 198Z"
          fill="#c7d3e7"
          stroke="#9eafc8"
          strokeWidth=".6"
        />
        <path
          d="M184 194Q185 200 196 201L415 211Q426 208 425 204"
          fill="none"
          stroke="#6b7f9d"
          strokeWidth="2"
        />
      </g>
      <g data-object="pencils" className={styles.pencils} filter={paint("shadow")}>
        <g transform="rotate(-13 490 160)">
          <path d="M484 91L488 80L492 91V171H484Z" fill={paint("violet")} />
          <path d="M488 80L486 86H490Z" fill="#5a506b" />
          <path d="M485 94V164" stroke="#ddc7fb" strokeWidth="2" />
        </g>
        <g transform="rotate(7 505 150)">
          <path d="M500 77L505 63L510 77V166H500Z" fill={paint("yellow")} />
          <path d="M505 63L503 69H507Z" fill="#5d5264" />
          <path d="M502 81V162" stroke="#fff0a4" strokeWidth="2" />
        </g>
        <g transform="rotate(18 514 166)">
          <path d="M510 100L514 89L519 100V176H510Z" fill={paint("violet")} />
          <path d="M514 89L512 95H517Z" fill="#58536b" />
        </g>
        <path d="M477 143L526 145L521 200Q499 210 481 198Z" fill={paint("pot")} />
        <ellipse cx="501" cy="144" rx="25" ry="6" fill="#e0e7f4" />
        <path d="M481 149L485 195" stroke="white" strokeWidth="3" opacity=".7" />
      </g>
      <g data-object="calendar" className={styles.calendar} filter={paint("shadow")}>
        <path d="M390 127L460 131L475 218L411 214Z" fill="var(--academic-calendar-side, #8d7bc1)" />
        <path d="M382 126Q383 122 388 122L459 126L449 217L370 212Z" fill={paint("paper")} />
        <path d="M382 126Q383 121 388 122L459 126L456 145L379 141Z" fill={paint("calendar")} />
        {[392, 411, 430, 449].map((x) => (
          <path
            key={x}
            d={`M${x} 133q-5-19 2-21q7-1 4 14`}
            fill="none"
            stroke="#adbad3"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        ))}
        <g transform="matrix(1 .055 -.1 1 385 150)">
          {[0, 1, 2].map((row) =>
            [0, 1, 2, 3].map((col) => (
              <rect
                key={`${row}-${col}`}
                x={col * 16}
                y={row * 17}
                width="11"
                height="11"
                rx="2"
                fill={
                  row === 1 && col === 1 ? "var(--academic-calendar-selected, #a08ada)" : "#d5dfef"
                }
              />
            )),
          )}
        </g>
        <path
          d="M449 217L465 219"
          stroke="var(--academic-calendar-foot, #b4a4d8)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
