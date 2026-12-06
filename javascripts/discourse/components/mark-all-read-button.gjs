import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { on } from "@ember/modifier";
import { action } from "@ember/object";
import { service } from "@ember/service";
import icon from "discourse/helpers/d-icon";
import { popupAjaxError } from "discourse/lib/ajax-error";
import { i18n } from "discourse-i18n";
import markAllUnseenRead from "../lib/mark-all-read";
import unreadCounter from "../lib/unread-counter";

// Button "Alle als gelesen markieren" über der Liste "Ungelesene Beiträge"
// (/unseen). Nur sichtbar, solange es dort etwas Ungelesenes gibt.
export default class MarkAllReadButton extends Component {
  @service currentUser;
  @service dialog;
  @service router;

  @tracked busy = false;

  get shouldShow() {
    const route = this.router.currentRouteName || "";
    return (
      !!this.currentUser &&
      route.startsWith("discovery.unseen") &&
      (unreadCounter.count > 0 || this.busy)
    );
  }

  get label() {
    return this.busy
      ? i18n(themePrefix("unread.marking"))
      : settings.mark_all_read_text ||
          i18n(themePrefix("unread.mark_all_read"));
  }

  @action
  confirm() {
    if (this.busy) {
      return;
    }
    if (!settings.mark_all_read_confirm) {
      return this.markAll();
    }
    this.dialog.yesNoConfirm({
      message: i18n(themePrefix("unread.mark_all_read_confirm")),
      didConfirm: () => this.markAll(),
    });
  }

  async markAll() {
    this.busy = true;
    try {
      await markAllUnseenRead();
    } catch (error) {
      popupAjaxError(error);
    } finally {
      this.busy = false;
      await unreadCounter.refresh(true);
      this.router.refresh();
    }
  }

  <template>
    {{#if this.shouldShow}}
      <div class="cs-mark-read">
        <button
          type="button"
          class="btn btn-default cs-mark-read__button"
          disabled={{this.busy}}
          {{on "click" this.confirm}}
        >
          {{icon "check"}}
          <span class="d-button-label">{{this.label}}</span>
        </button>
      </div>
    {{/if}}
  </template>
}
