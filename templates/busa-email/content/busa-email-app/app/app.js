// Thin entry point: every real implementation lives under ./js/*.js as plain
// ES modules (no build step, no framework — see kelly-app-skill-creator's
// runtime-architecture.md). This file only wires the modules together and
// bootstraps the page.
import { toast } from "./js/api.js";
import { activeHelpTab, closeHelp, isHelpOpen, openHelp, setHelpTab } from "./js/help-modal.js";
import { applyTranslations, onLanguageChange, setLanguageMode, t } from "./js/i18n.js";
import { decide, loadMore, refresh, renderAll, wireList } from "./js/list-detail.js";
import { applyRouteFromHash, navigateTo, registerRouterHooks, syncRoute } from "./js/router.js";
import { copySetupPrompt, ensureLocalBusabaseConnection, registerSetupHooks } from "./js/setup.js";
import {
  closeDetailActionMenu,
  pollLock,
  setMobileSidebarOpen,
  syncModeButtons,
  syncResponsiveShell,
  toggleSidebar,
} from "./js/shell.js";
import { $, store } from "./js/store.js";

// --- Wire up the circular edges between modules (see each module's own
// comments for why): setup.js and router.js need the real refresh(), and
// router.js also needs the real Help modal + shell functions. ---
registerSetupHooks({ refresh });
registerRouterHooks({
  isHelpOpen,
  openHelp,
  closeHelp,
  activeHelpTab,
  syncModeButtons,
});
onLanguageChange(() => {
  renderAll();
});

function wire() {
  $("helpButton").onclick = () => openHelp();
  $("mobileHelpButton").onclick = () => openHelp();
  $("providerGateHelpButton").onclick = () => openHelp("config");
  $("setupCopyPrompt").onclick = copySetupPrompt;
  $("closeHelp").onclick = () => closeHelp();
  $("helpModal").addEventListener("click", (event) => {
    if (event.target.id === "helpModal") closeHelp();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (isHelpOpen()) return closeHelp();
    if (store.openActionMenu) return closeDetailActionMenu();
    // Escape closes the split selection (not a full page, which has Back).
    const editing = event.target instanceof HTMLElement && event.target.matches("input, textarea, select");
    if (!editing && store.page === "view" && store.selectedId && store.presentation !== "page") {
      navigateTo({ selectedId: null });
    }
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".action-cluster")) closeDetailActionMenu();
    const option = event.target.closest?.("[data-ui-language-option]");
    if (option && !(event.target instanceof HTMLInputElement && event.target.matches("[data-ui-language]"))) {
      const input = option.querySelector("[data-ui-language]");
      if (input instanceof HTMLInputElement) {
        event.preventDefault();
        setLanguageMode(input.value);
      }
    }
  });
  document.addEventListener("change", (event) => {
    const input = event.target;
    if (input instanceof HTMLInputElement && input.matches("[data-ui-language]")) {
      setLanguageMode(input.value);
    }
  });
  $("sidebarToggle").onclick = toggleSidebar;
  $("mobileSidebarToggle").onclick = () => setMobileSidebarOpen(true);
  $("sidebarScrim").onclick = () => setMobileSidebarOpen(false);
  $("detailBack").onclick = () => navigateTo({ selectedId: null });
  window.addEventListener("resize", () => {
    syncResponsiveShell();
    renderAll();
  });
  document.querySelectorAll("[data-help-tab]").forEach((button) => {
    button.onclick = () => {
      setHelpTab(button.dataset.helpTab);
      syncRoute({ push: true });
    };
  });
  $("approveSelected").onclick = () => decide("approve_proposed");
  $("archiveSelected").onclick = () => decide("approve_archive");
  $("draftSelected").onclick = () => decide("draft_reply");
  $("reviewSelected").onclick = () => decide("needs_review");
  $("noActionSelected").onclick = () => decide("no_action");
  $("bulkDecisionSelect").onchange = (event) => {
    const action = event.target.value;
    if (!action) return;
    decide(action).finally(() => {
      event.target.value = "";
    });
  };
  wireList();
  $("loadMore").onclick = () => loadMore();
  $("searchInput").addEventListener("input", () => refresh({ preserveScroll: false, reuse: true }));
  $("overviewRefresh").onclick = () => refresh({ preserveScroll: false }).catch((error) => toast(error.message));
  $("overviewOpenQueue").onclick = () => navigateTo({ page: "view", mode: "needs_review", selectedId: null });
  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.onclick = () => {
      setMobileSidebarOpen(false);
      navigateTo({ page: "view", mode: button.dataset.mode, selectedId: null }, { refresh: true });
    };
  });
  document.querySelectorAll("[data-page]").forEach((button) => {
    button.onclick = () => {
      setMobileSidebarOpen(false);
      navigateTo({ page: button.dataset.page, selectedId: null }, { refresh: true });
    };
  });
}

async function bootstrap() {
  applyTranslations();
  syncResponsiveShell();
  if (!(await ensureLocalBusabaseConnection())) return;
  wire();
  syncModeButtons();
  window.addEventListener("hashchange", () => applyRouteFromHash({ refreshData: true }));
  refresh({ preserveScroll: false }).catch((error) => toast(error.message));
  // Neither timer reads for a hidden tab. Both run once when the tab is shown
  // again, so a lock taken or released in the meantime shows up at once.
  const lockTick = () => {
    if (!document.hidden) pollLock().catch((error) => toast(error.message));
  };
  const refreshTick = () => {
    if (!document.hidden && store.pagesLoaded === 1) refresh().catch((error) => toast(error.message));
  };
  store.lockTimer = setInterval(lockTick, 3000);
  store.refreshTimer = setInterval(refreshTick, 15000);
  document.addEventListener("visibilitychange", () => {
    lockTick();
    refreshTick();
  });
}

bootstrap().catch((error) => toast(error.message));
