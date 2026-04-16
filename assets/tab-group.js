/**
 * Tab Group — tab-group.js
 *
 * Web Component that manages:
 *  - Tab switching with ARIA state management
 *  - URL query param sync (pushState) so tabs can be deep-linked
 *  - Browser back / forward navigation via popstate
 *  - Keyboard navigation (ARIA tab-panel pattern)
 *  - Theme-editor live-preview support
 */

if (!customElements.get('tab-group')) {
  class TabGroup extends HTMLElement {
    // ── Lifecycle ──────────────────────────────────────────────────────────

    connectedCallback() {
      this._urlParam = this.dataset.urlParam || 'tab';
      this._buttons  = Array.from(this.querySelectorAll('.tab-group__btn'));
      this._panels   = Array.from(this.querySelectorAll('.tab-group__panel'));

      if (!this._buttons.length) return;

      this._buttons.forEach(btn => {
        btn.addEventListener('click', this._onBtnClick.bind(this));
      });

      const nav = this.querySelector('.tab-group__nav');
      if (nav) nav.addEventListener('keydown', this._onKeyDown.bind(this));

      this._boundPopState = this._onPopState.bind(this);
      window.addEventListener('popstate', this._boundPopState);

      // Initialise from URL param, falling back to first tab
      this._initFromUrl();

      // Theme editor: re-init when block settings change
      document.addEventListener('shopify:block:select', (e) => {
        if (this.contains(e.target)) this._initFromUrl();
      });
    }

    disconnectedCallback() {
      window.removeEventListener('popstate', this._boundPopState);
    }

    // ── Private helpers ────────────────────────────────────────────────────

    _initFromUrl() {
      const params   = new URLSearchParams(window.location.search);
      const tabSlug  = params.get(this._urlParam);

      if (tabSlug) {
        const target = this._buttons.find(b => b.dataset.tab === tabSlug);
        if (target) {
          this._activateTab(target, false);
          return;
        }
      }

      // Default: first tab
      if (this._buttons[0]) this._activateTab(this._buttons[0], false);
    }

    _activateTab(btn, pushToHistory = true) {
      const tabSlug = btn.dataset.tab;

      // Update buttons
      this._buttons.forEach(b => {
        const active = b === btn;
        b.setAttribute('aria-selected', active ? 'true' : 'false');
        b.classList.toggle('is-active', active);
        // tabIndex follows ARIA roving tabindex pattern
        b.tabIndex = active ? 0 : -1;
      });

      // Update panels
      this._panels.forEach(panel => {
        const active = panel.dataset.tab === tabSlug;
        if (active) {
          panel.removeAttribute('hidden');
          panel.classList.add('is-active');
        } else {
          panel.setAttribute('hidden', '');
          panel.classList.remove('is-active');
        }
      });

      // Sync URL (avoid pushing duplicate history entries)
      if (pushToHistory) {
        const currentParams = new URLSearchParams(window.location.search);
        if (currentParams.get(this._urlParam) !== tabSlug) {
          const url = new URL(window.location.href);
          url.searchParams.set(this._urlParam, tabSlug);
          window.history.pushState(
            { tabGroupId: this.id, tabSlug, urlParam: this._urlParam },
            '',
            url.toString()
          );
        }
      }
    }

    // ── Event handlers ─────────────────────────────────────────────────────

    _onBtnClick(event) {
      const btn = event.currentTarget;
      if (btn.getAttribute('aria-selected') === 'true') return;
      this._activateTab(btn, true);
    }

    /**
     * ARIA Authoring Practices Guide keyboard navigation for tab panels:
     * https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
     */
    _onKeyDown(event) {
      const activeBtn   = this._buttons.find(b => b.getAttribute('aria-selected') === 'true');
      const activeIndex = this._buttons.indexOf(activeBtn);
      const total       = this._buttons.length;
      let   nextIndex   = activeIndex;

      switch (event.key) {
        case 'ArrowLeft':
        case 'ArrowUp':
          event.preventDefault();
          nextIndex = activeIndex > 0 ? activeIndex - 1 : total - 1;
          break;

        case 'ArrowRight':
        case 'ArrowDown':
          event.preventDefault();
          nextIndex = activeIndex < total - 1 ? activeIndex + 1 : 0;
          break;

        case 'Home':
          event.preventDefault();
          nextIndex = 0;
          break;

        case 'End':
          event.preventDefault();
          nextIndex = total - 1;
          break;

        default:
          return;
      }

      const nextBtn = this._buttons[nextIndex];
      this._activateTab(nextBtn, true);
      nextBtn.focus();
    }

    _onPopState(event) {
      const state = event.state;

      if (state && state.tabGroupId === this.id) {
        // This popstate belongs to us
        const target = this._buttons.find(b => b.dataset.tab === state.tabSlug);
        if (target) {
          this._activateTab(target, false);
          return;
        }
      }

      // Generic URL change — re-read param in case another group pushed it
      this._initFromUrl();
    }
  }

  customElements.define('tab-group', TabGroup);
}
