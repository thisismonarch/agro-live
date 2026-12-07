import { CountryBlock, ProCountryBlock, ShareBlock } from "@/components/overview/CountryBlocks";
import { AlertsContainer, MetricsGrid, UpgradeBanner } from "@/components/overview/DashboardTop";
import PriceAlertsBlock from "@/components/overview/PriceAlertsBlock";
import QuickSyntheticOrder from "@/components/overview/QuickSyntheticOrder";
import TechnicalCharts from "@/components/overview/TechnicalCharts";
import PageTab from "@/components/shell/PageTab";
import { WalkthroughCard } from "@/components/shell/Walkthrough";

/** Overview (legacy #overviewTab 2766-2831 with the sections v57/v67/v80 placed in it). */
export default function Page() {
  return (
    <PageTab page="overview">
      <UpgradeBanner />
      <WalkthroughCard which="overview" />
      <AlertsContainer />
      <MetricsGrid />
      <TechnicalCharts />
      <QuickSyntheticOrder />
      <div id="overviewSlot" className="page-slot">
        <CountryBlock />
        <ShareBlock />
        <ProCountryBlock />
        <PriceAlertsBlock />
      </div>
    </PageTab>
  );
}
