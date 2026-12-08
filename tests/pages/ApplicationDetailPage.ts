import { Page, Locator } from "@playwright/test";

export class ApplicationDetailPage {
  readonly heading: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByTestId("application-heading");
  }

  async goto(id: string) {
    await this.page.goto(`/applications/${id}`);
  }

  // Each field is <dt>Label</dt><dd>Value</dd>. The value is the <dd> right after the <dt> with this label.
  fieldValue(label: string): Locator {
    return this.page.locator(`xpath=//dt[normalize-space()="${label}"]/following-sibling::dd[1]`);
  }
}
