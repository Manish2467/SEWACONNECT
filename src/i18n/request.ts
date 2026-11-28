import { getRequestConfig } from "next-intl/server";
import { defaultLocale } from "./config";

export default getRequestConfig(async () => {
  // Single locale for now; no cookie/header read keeps pages statically renderable.
  const locale = defaultLocale;
  return {
    locale,
    timeZone: "Asia/Kathmandu",
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
