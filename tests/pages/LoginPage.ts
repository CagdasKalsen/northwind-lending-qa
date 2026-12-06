import { Page ,Locator} from "@playwright/test";

export class LoginPage{
    email:Locator;
    password:Locator;
    signInButton:Locator;
     page:Page;
    constructor(page:Page) {
        this.email = page.getByLabel("Email");
        this.password = page.getByLabel("Password");
         this.signInButton = page.getByRole("button", { name: "Sign in" });
        this.page = page;
    }
   async login(userEmail:string,  userPassword:string){
    await this.email.fill(userEmail);
    await this.password.fill(userPassword);
    await this.signInButton.click();
    }

    async goto() {
        await this.page.goto("/login");
    }
 }