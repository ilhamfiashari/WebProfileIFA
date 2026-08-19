import { Column, Heading, Meta, Schema, Text } from "@once-ui-system/core";
import { ContactForm } from "@/components/ContactForm";
import { baseURL, about, contact, person } from "@/resources";

export async function generateMetadata() {
  return Meta.generate({
    title: contact.title,
    description: contact.description,
    baseURL: baseURL,
    image: `/api/og/generate?title=${encodeURIComponent(contact.title)}`,
    path: contact.path,
  });
}

export default function Contact() {
  return (
    <Column maxWidth="s" paddingTop="24" horizontal="center" gap="l">
      <Schema
        as="webPage"
        baseURL={baseURL}
        path={contact.path}
        title={contact.title}
        description={contact.description}
        image={`/api/og/generate?title=${encodeURIComponent(contact.title)}`}
        author={{
          name: person.name,
          url: `${baseURL}${about.path}`,
          image: `${baseURL}${person.avatar}`,
        }}
      />
      <Column horizontal="center" align="center" gap="8">
        <Heading variant="heading-strong-xl">{contact.label}</Heading>
        <Text onBackground="neutral-weak" align="center">
          Have a project in mind or just want to say hi? Send a message below.
        </Text>
      </Column>
      <ContactForm />
    </Column>
  );
}
