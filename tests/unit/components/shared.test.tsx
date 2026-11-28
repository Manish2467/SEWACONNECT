import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { FileDropzone } from "@/components/shared/file-dropzone";
import { StatusBadge } from "@/components/shared/status-badge";
import { Stepper } from "@/components/shared/stepper";
import { VerificationBadges } from "@/components/shared/verification-badge";
import { UPLOAD_RULES } from "@/lib/validation/files";
import { renderWithProviders } from "../../support/render";

describe("StatusBadge", () => {
  it("renders the label with its tone", () => {
    renderWithProviders(<StatusBadge label="Pending" tone="warning" />);
    expect(screen.getByText("Pending").closest("[data-tone]")).toHaveAttribute(
      "data-tone",
      "warning",
    );
  });
});

describe("EmptyState / ErrorState", () => {
  it("renders title, description and action", () => {
    renderWithProviders(
      <EmptyState title="No bookings" description="Nothing yet" action={<button>Go</button>} />,
    );
    expect(screen.getByRole("heading", { name: "No bookings" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go" })).toBeInTheDocument();
  });

  it("announces errors as alerts", () => {
    renderWithProviders(<ErrorState title="Failed" reference="abc" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Failed");
  });
});

describe("Stepper", () => {
  const steps = [
    { id: "a", label: "Personal" },
    { id: "b", label: "Services" },
    { id: "c", label: "Review" },
  ];
  it("marks the current step and completed steps", () => {
    renderWithProviders(<Stepper steps={steps} current={1} />);
    expect(document.querySelector('[aria-current="step"]')).toHaveTextContent("Services");
    expect(screen.getByText("(completed)")).toBeInTheDocument();
  });
});

describe("VerificationBadges", () => {
  it("shows only the credentials it is given", () => {
    renderWithProviders(
      <VerificationBadges
        credentials={[{ type: "IDENTITY", verifiedAt: "2026-11-02T05:00:00Z" }]}
      />,
    );
    expect(screen.getByRole("button", { name: /Identity document reviewed/ })).toBeInTheDocument();
    expect(screen.queryByText(/Qualification reviewed/)).not.toBeInTheDocument();
  });

  it("shows a neutral state when there are no verified credentials", () => {
    renderWithProviders(<VerificationBadges credentials={[]} />);
    expect(screen.getByText("Not yet verified")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("explains the scope and limits of the badge on hover", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <VerificationBadges
        credentials={[{ type: "IDENTITY", verifiedAt: "2026-11-02T05:00:00Z" }]}
      />,
    );
    await user.hover(screen.getByRole("button", { name: /Identity document reviewed/ }));
    expect(await screen.findAllByText(/not a guarantee of safety/)).not.toHaveLength(0);
    expect(
      (await screen.findAllByText(/Reviewed by SewaConnect on Nov 2, 2026/)).length,
    ).toBeGreaterThan(0);
  });
});

describe("FileDropzone", () => {
  function Harness() {
    const [files, setFiles] = useState<File[]>([]);
    return (
      <FileDropzone
        label="Upload photos"
        rule={UPLOAD_RULES.bookingPhotos}
        files={files}
        onFilesChange={setFiles}
      />
    );
  }

  it("accepts images, lists them and allows removal", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness />);
    const input = screen.getByLabelText("Upload photos");
    await user.upload(input, new File(["x"], "leak.jpg", { type: "image/jpeg" }));
    expect(screen.getByText("leak.jpg")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove leak.jpg" }));
    expect(screen.queryByText("leak.jpg")).not.toBeInTheDocument();
  });

  it("reports rejected file types", async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderWithProviders(<Harness />);
    await user.upload(
      screen.getByLabelText("Upload photos"),
      new File(["<svg/>"], "evil.svg", { type: "image/svg+xml" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("evil.svg is not an accepted file type.");
  });
});
