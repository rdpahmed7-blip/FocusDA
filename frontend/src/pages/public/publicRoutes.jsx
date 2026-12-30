import { site, siteConfig } from "../../content/site.js";
import { AboutTemplate } from "../../templates/public/AboutTemplate.jsx";
import { ContactTemplate } from "../../templates/public/ContactTemplate.jsx";
import { FaqTemplate } from "../../templates/public/FaqTemplate.jsx";
import { FeaturesTemplate } from "../../templates/public/FeaturesTemplate.jsx";
import { HomeTemplate } from "../../templates/public/HomeTemplate.jsx";
import { HowItWorksTemplate } from "../../templates/public/HowItWorksTemplate.jsx";
import { LegalTemplate } from "../../templates/public/LegalTemplate.jsx";
import { PricingTemplate } from "../../templates/public/PricingTemplate.jsx";
import { TeamTemplate } from "../../templates/public/TeamTemplate.jsx";
import { NotFoundPage } from "./NotFoundPage.jsx";
import { PublicPage } from "./PublicPage.jsx";

const legal = { labels: site.legal, launchDate: siteConfig.launch_date };

const PAGES = [
  { template: HomeTemplate, content: site.home },
  { template: AboutTemplate, content: site.about },
  { template: FeaturesTemplate, content: site.features },
  { template: HowItWorksTemplate, content: site.how },
  { template: PricingTemplate, content: site.pricing },
  { template: TeamTemplate, content: site.team, contactHelp: site.contact.card.text },
  { template: FaqTemplate, content: site.faq },
  {
    template: ContactTemplate,
    content: site.contact,
    supportEmail: siteConfig.support_email,
  },
  { template: LegalTemplate, content: site.privacy, ...legal },
  { template: LegalTemplate, content: site.terms, ...legal },
];

export const publicRoutes = [
  ...PAGES.map((page) => ({ path: page.content.path, element: <PublicPage {...page} /> })),
  { path: site.not_found.path, element: <NotFoundPage /> },
  { path: "*", element: <NotFoundPage /> },
];

export const manualRoute = {
  path: site.manual.path,
  lazy: async () => ({ Component: (await import("./ManualPage.jsx")).ManualPage }),
};
