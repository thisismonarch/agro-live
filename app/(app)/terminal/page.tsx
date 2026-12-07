import PageTab from "@/components/shell/PageTab";
import { WalkthroughCard } from "@/components/shell/Walkthrough";
import TerminalChat from "@/components/terminal/TerminalChat";

/** Terminal (legacy #terminalPage 2954-2966; #terminalTab is filled by initTerminal). Not plan-gated. */
export default function Page() {
  return (
    <PageTab page="terminal" top={<WalkthroughCard which="terminal" />}>
      <div className="content-box mb-[1rem] flex justify-between items-center gap-[1rem] flex-wrap">
        <div>
          <strong>Agrofix Terminal.</strong> Ask natural-language questions about agricultural commodities, markets and procurement.
          <div className="text-[0.9rem] text-[color:var(--text-secondary)] mt-[0.3rem]">
            Analyse the embedded market data, compare reference prices and work through indicative calculations.
          </div>
        </div>
      </div>
      <TerminalChat />
    </PageTab>
  );
}
