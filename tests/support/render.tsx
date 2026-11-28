import { render, type RenderOptions } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import messages from "@/messages/en.json";

/** Render with the same providers as the root layout. */
export function renderWithProviders(ui: ReactElement, options?: RenderOptions) {
  return render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Asia/Kathmandu">
      <TooltipProvider>{ui}</TooltipProvider>
    </NextIntlClientProvider>,
    options,
  );
}
