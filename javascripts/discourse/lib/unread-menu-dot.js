import unreadCounter from "./unread-counter";

// Punkt am Menü-Symbol (☰) in der Kopfzeile, solange es ungelesene Beiträge
// gibt. Auf Handys steckt die Seitenleiste (und damit "Ungelesene Beiträge")
// im Menü – so sieht man auch bei geschlossenem Menü, dass es Neues gibt.
//
// Setzt nur die Body-Klasse "cs-has-unread"; die Darstellung steht in
// common.scss. Gleiche Zählweise wie der Seitenleisten-Link
// (Einstellung sidebar_unread_mode).

function setFlag(hasUnread) {
  document.body.classList.toggle("cs-has-unread", hasUnread);
}

export default function setupUnreadMenuDot(api) {
  if (!api.getCurrentUser()) {
    return;
  }

  if (settings.sidebar_unread_mode !== "verfolgt") {
    unreadCounter.onChange((count) => setFlag(count > 0));
    return;
  }

  // Modus "verfolgt": Zähler live aus topicTrackingState
  const tracking = api.container.lookup("service:topic-tracking-state");
  if (!tracking) {
    return;
  }
  const update = () =>
    setFlag(tracking.countUnread() + tracking.countNew() > 0);
  tracking.onStateChange?.(update);
  update();
}
