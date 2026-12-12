export function getSiteUrl(rootDomain = process.env.ROOT_DOMAIN) {
  if (!rootDomain || rootDomain === "localhost") {
    return new URL("http://localhost:3000");
  }
  return new URL(`https://${rootDomain}`);
}

export const demoStoreSlug = "richmart";

export const landingSupportingLine =
  "Everyday tech, home essentials, live Rich Logistics tracking, and an embedded Amazon Bedrock AI assistant.";
