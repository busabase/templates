// Connection UX Contract gate — now `busabase-sdk/airapp-gate`, configured.
//
// The three screens (connect / choose a Space / initialize the workspace), the
// state machine behind them, and their stylesheet used to be duplicated in
// this app. All of that is the SDK's now; what remains here is the part that
// is genuinely this app's own: its name, whether this run owes a gate at all,
// and what "initialize" does. The first-run product onboarding that follows a
// successful connect stays in app.js — it is this app's own product step, not
// part of the gate.
import { createAirAppConnectGate } from "../vendor/busabase-airapp-gate.js";
import { getProvider } from "./providers/index.js?v=0.5.0";
import { detectAirAppRuntime, shouldUseLocalAirAppGateway } from "../vendor/busabase-airapp.js";

const isDemo = () => new URLSearchParams(window.location.search).has("demo");

const gate = createAirAppConnectGate({
  appName: "Busa Sales Outreach",
  demoHref: "?demo=1#/overview",
  shouldGate: async () => !isDemo() && shouldUseLocalAirAppGateway(await detectAirAppRuntime()),
  onProvision: async () => (await getProvider()).provisionResources(),
});

export const passConnectGate = (options) => gate.pass(options);
export const closeConnectGate = () => gate.close();
export const renderSetupRequired = (error, onRetry) => gate.renderSetupRequired(error, onRetry);
export const connectGateStatus = () => gate.status();
