import CollateralCalculator from "@/components/enterprise/CollateralCalculator";
import EnterpriseFeatures from "@/components/enterprise/EnterpriseFeatures";
import PageTab from "@/components/shell/PageTab";
import { WalkthroughCard } from "@/components/shell/Walkthrough";

/** Enterprise (legacy #enterpriseTab; sections enterpriseFeaturesBlock and collateralTab, PAGE_SUBS 4234). */
export default function Page() {
  return (
    <PageTab page="enterprise" top={<WalkthroughCard which="enterprise" />}>
      <div id="enterpriseSlot" className="page-slot">
        <EnterpriseFeatures />
        <CollateralCalculator />
      </div>
    </PageTab>
  );
}
