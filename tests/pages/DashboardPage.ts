import {Page,Locator} from '@playwright/test'
export class DashboardPage{
    welcomeHeading:Locator;

    constructor(page:Page){
        this.welcomeHeading = page.getByTestId("welcome-heading");
    }
}