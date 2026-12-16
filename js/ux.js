/**
 * UX feature initializers.
 *
 * Each feature is independently initialized so missing markup or an error
 * in one feature does not prevent other features from running.
 */
(() => {
  "use strict";

  const root = document.documentElement;

  /*
   * Replace the fallback class when JavaScript runs.
   *
   * Without JavaScript, `.no-js` remains and the navigation uses its
   * non-interactive fallback presentation.
   */
  root.classList.remove("no-js");
  root.classList.add("js");

  /**
   * Show the back-to-top link after the page header leaves the viewport.
   */
  const initScrollButton = () => {
    const button = document.querySelector(".scroll-to-top");
    const header = document.querySelector("header");

    // Stop only this initializer when its optional markup is absent.
    if (!button) return;

    /**
     * Keep visual and interactive states synchronized.
     */
    const setButtonVisibility = (visible) => {
      const hidden = !visible;

      button.setAttribute("aria-hidden", String(hidden));
      button.toggleAttribute("inert", hidden);
    };

    // Prevent a visible flash while the initial scroll position is measured.
    setButtonVisibility(false);

    if (!header) return;

    if (typeof IntersectionObserver === "function") {
      const observer = new IntersectionObserver(
        ([entry]) => setButtonVisibility(!entry.isIntersecting),
        { threshold: 0 }
      );

      observer.observe(header);
      return;
    }

    // Provide a small fallback for browsers without IntersectionObserver.
    let scrollFrame;
    const syncButton = () => {
      scrollFrame = undefined;
      setButtonVisibility(header.getBoundingClientRect().bottom <= 0);
    };

    const handleScroll = () => {
      if (scrollFrame !== undefined) return;
      scrollFrame = requestAnimationFrame(syncButton);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    syncButton();
  };

  /**
   * Initialize the responsive mobile navigation.
   */
  const initMobileMenu = () => {
    /*
     * Find the elements required by this feature. If one is absent, stop
     * only the mobile-menu initializer.
     */
    const menu = document.querySelector("#mainMenu");
    const openButton = document.querySelector(".mobile-menu-open");
    const closeButton = document.querySelector(".mobile-menu-close");

    if (!menu || !openButton || !closeButton) return;

    /*
     * Match the SCSS desktop rule, which takes effect above 768px. Using a
     * media query avoids retaining a stale inert state while styles update.
     */
    const mobileMenuQuery = window.matchMedia("(max-width: 768px)");
    const isMobileMenu = () => mobileMenuQuery.matches;

    /*
     * Identify controls that may participate in the menu's focus loop.
     */
    const focusableSelector = [
      "a[href]",
      "button:not([disabled])",
      "summary",
      "[tabindex]:not([tabindex='-1'])"
    ].join(",");

    /*
     * Track the previous responsive mode so resizing within the same mode
     * does not repeatedly reset an open menu.
     */
    let previousMobileMode;

    /*
     * Preserve the original inert state of content outside the menu.
     */
    let backgroundState = new Map();

    /**
     * Set the navigation's inert state explicitly.
     *
     * `inert` is a Boolean attribute. Removing the attribute guarantees that
     * the desktop navigation becomes interactive.
     */
    const setMenuInert = (inert) => {
      menu.toggleAttribute("inert", inert);
    };

    /**
     * Find the document branches outside the navigation.
     *
     * Walk from the navigation toward the document root and collect sibling
     * branches at each level.
     */
    const getBackgroundElements = () => {
      const elements = [];
      let branch = menu;

      /*
       * Stop before the root. Making an ancestor of the menu inert would
       * disable the menu itself.
       */
      while (
        branch.parentElement &&
        branch.parentElement !== root
      ) {
        for (const sibling of branch.parentElement.children) {
          if (
            sibling !== branch &&
            sibling instanceof HTMLElement
          ) {
            elements.push(sibling);
          }
        }

        branch = branch.parentElement;
      }

      return elements;
    };

    /**
     * Enable or disable interaction with content obscured by the overlay.
     *
     * Existing inert attributes are preserved and restored accurately.
     */
    const setBackgroundInert = (inert) => {
      if (inert) {
        /*
         * Avoid overwriting the original states if the menu is already open.
         */
        if (backgroundState.size > 0) return;

        backgroundState = new Map(
          getBackgroundElements().map((element) => [
            element,
            element.hasAttribute("inert")
          ])
        );

        // Disable each background branch.
        for (const element of backgroundState.keys()) {
          element.toggleAttribute("inert", true);
        }

        return;
      }

      // Restore each branch to its original state.
      for (const [element, previousState] of backgroundState) {
        element.toggleAttribute("inert", previousState);
      }

      backgroundState.clear();
    };

    /**
     * Return only currently rendered focus targets.
     *
     * The rendered-size check excludes controls hidden by responsive CSS.
     */
    const getFocusableElements = () =>
      [...menu.querySelectorAll(focusableSelector)].filter(
        (element) => element.getClientRects().length > 0
      );

    /**
     * Open the mobile overlay.
     */
    const openMenu = () => {
      /*
       * Ignore desktop activation and repeated activation while the menu is
       * already open.
       */
      if (
        !isMobileMenu() ||
        menu.classList.contains("is-open")
      ) {
        return;
      }

      /*
       * Make the menu interactive before displaying it so the close control
       * can receive focus.
       */
      setMenuInert(false);
      menu.classList.add("is-open");
      openButton.setAttribute("aria-expanded", "true");

      // Lock scrolling and disable the obscured page.
      document.body.classList.add("menu-is-open");
      setBackgroundInert(true);

      /*
       * Wait until the open state is rendered before focusing the closer.
       */
      requestAnimationFrame(() => closeButton.focus());
    };

    /**
     * Close the mobile overlay.
     *
     * Focus normally returns to the opener. Link activation can disable that
     * behavior because navigation determines the next focus context.
     */
    const closeMenu = ({ restoreFocus = true } = {}) => {
      // Start the visual closing transition.
      menu.classList.remove("is-open");
      openButton.setAttribute("aria-expanded", "false");

      // Restore page scrolling and background access.
      document.body.classList.remove("menu-is-open");
      setBackgroundInert(false);

      /*
       * Return focus before disabling the closing menu.
       */
      if (restoreFocus && isMobileMenu()) {
        openButton.focus();
      }

      /*
       * Keep the closed menu inert only in mobile mode. This explicitly
       * removes inert whenever desktop styles display the navigation.
       */
      setMenuInert(isMobileMenu());
    };

    /**
     * Handle keyboard interaction while the overlay is open.
     */
    const handleKeydown = (event) => {
      // Ignore keyboard events while the overlay is closed.
      if (!menu.classList.contains("is-open")) return;

      // Allow Escape to dismiss the overlay.
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }

      // Only Tab requires focus-loop handling.
      if (event.key !== "Tab") return;

      const focusableElements = getFocusableElements();
      const firstElement = focusableElements[0];
      const lastElement = focusableElements.at(-1);

      // Stop if the menu has no available focus targets.
      if (!firstElement) return;

      /*
       * Recover focus if it somehow moves outside the menu.
       */
      if (!menu.contains(document.activeElement)) {
        event.preventDefault();
        firstElement.focus();
        return;
      }

      /*
       * Wrap Shift+Tab from the first control to the last control.
       */
      if (
        event.shiftKey &&
        document.activeElement === firstElement
      ) {
        event.preventDefault();
        lastElement.focus();
        return;
      }

      /*
       * Wrap Tab from the last control to the first control.
       */
      if (
        !event.shiftKey &&
        document.activeElement === lastElement
      ) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    /**
     * Close the overlay after a navigation link is selected.
     */
    const handleMenuClick = (event) => {
      // Ensure the target supports `closest()`.
      if (!(event.target instanceof Element)) return;

      // Ignore clicks that did not originate from a link.
      if (!event.target.closest("a[href]")) return;

      // Desktop navigation does not use overlay behavior.
      if (!isMobileMenu()) return;

      /*
       * Do not restore opener focus because the link determines the next
       * navigation or focus context.
       */
      closeMenu({ restoreFocus: false });
    };

    /**
     * Synchronize the menu when responsive styles change mode.
     */
    const syncMenu = () => {
      const mobileMode = isMobileMenu();

      /*
       * If the page remains in desktop mode, still remove inert explicitly.
       * This repairs any stale state left by a mobile layout.
       */
      if (mobileMode === previousMobileMode) {
        if (!mobileMode) {
          setMenuInert(false);
        }

        return;
      }

      previousMobileMode = mobileMode;

      // Clear temporary overlay state.
      menu.classList.remove("is-open");
      openButton.setAttribute("aria-expanded", "false");

      // Restore the page before applying the new mode.
      document.body.classList.remove("menu-is-open");
      setBackgroundInert(false);

      /*
       * A closed mobile menu is inert. A persistent desktop menu is always
       * interactive.
       */
      setMenuInert(mobileMode);
    };

    // Bind controls and responsive behavior.
    openButton.addEventListener("click", openMenu);
    closeButton.addEventListener("click", () => closeMenu());
    menu.addEventListener("click", handleMenuClick);
    document.addEventListener("keydown", handleKeydown);
    mobileMenuQuery.addEventListener("change", syncMenu);

    // Establish the correct state for the initial viewport.
    syncMenu();

    /*
     * Enable menu transitions only after the synchronized closed state has
     * been rendered. This prevents initialization from looking like a
     * user-triggered close animation.
     */
    requestAnimationFrame(() => {
      requestAnimationFrame(() => root.classList.add("menu-ready"));
    });
  };

  /**
   * Initialize UX features independently.
   */
  const init = () => {
    initMobileMenu();
    initScrollButton();

    // initAccordion();
    // initTabs();
    // initOtherFeature();
  };

  init();
})();
// Commons Book Club calendar options

document.addEventListener("click", event => {
  const button = event.target.closest(".book-club-calendar");

  if (!button) return;

  const session = button.closest(".book-club-session");

  // Toggle the calendar options if already created
  const existing = session.querySelector(
    ".book-club-calendar-options"
  );

  if (existing) {
    existing.hidden = !existing.hidden;
    button.setAttribute("aria-expanded", String(!existing.hidden));
    return;
  }

  const date = session.querySelector("time")
    .getAttribute("datetime");

  const title = "Commons Book Club: " + session.querySelector(
    ".book-club-session-title"
  ).textContent.trim();

  const location = "Commons Lounge (Clearihue C305)";

  const day = date.replace(/-/g, "");

  // Victoria time: 12:30pm
  const start = day + "T193000Z";

  // Editable one-hour placeholder
  const end = day + "T203000Z";

  const googleURL =
    "https://calendar.google.com/calendar/render?" +
    new URLSearchParams({
      action: "TEMPLATE",
      text: title,
      dates: start + "/" + end,
      location: location
    });

  const outlookURL =
  "https://outlook.office.com/calendar/0/deeplink/compose?" +
  new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    allday: "false",
    subject: title,
    startdt: date + "T19:30:00.000Z",
    enddt: date + "T20:30:00.000Z",
    location: location
  }).toString();

  const options = document.createElement("div");
  options.className = "book-club-calendar-options";

  function addLink(label, url) {
    const link = document.createElement("a");

    link.textContent = label;
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    options.appendChild(link);
  }

  addLink("Google Calendar", googleURL);
  addLink("Outlook Calendar", outlookURL);

  const download = document.createElement("button");

  download.type = "button";
  download.textContent = "Apple Calendar / Other";

  download.addEventListener("click", () => {

    const escapeICS = text => text
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,");

    const timestamp = new Date()
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");

    const calendar = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//UVic//Commons Book Club//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:commons-book-club-${date}@uvic.ca`,
      `DTSTAMP:${timestamp}`,
      `DTSTART:${start}`,
      `SUMMARY:${escapeICS(title)}`,
      `LOCATION:${escapeICS(location)}`,
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n") + "\r\n";

    const file = new Blob([calendar], {
      type: "text/calendar;charset=utf-8"
    });

    const url = URL.createObjectURL(file);
    const link = document.createElement("a");

    link.href = url;
    link.download = `commons-book-club-${date}.ics`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  options.appendChild(download);

  button.after(options);
  button.setAttribute("aria-expanded", "true");
});
// Independent Book Club card layout

(() => {
  function initBookClubLayout() {
    const schedule = document.querySelector(
      ".book-club-schedule"
    );

    if (!schedule || !window.ResizeObserver) return;

    const cards = [...schedule.querySelectorAll(
      ".book-club-session"
    )];

    schedule.classList.add("book-club-packed");

    function updateLayout() {
      const columns = [1, 1];

      const gap = parseFloat(
        getComputedStyle(document.documentElement).fontSize
      );

      cards.forEach((card, index) => {
        const column = index % 2;

        const height = Math.ceil(
          card.getBoundingClientRect().height + gap
        );

        card.style.setProperty(
          "--card-start", columns[column]
        );

        card.style.setProperty(
          "--card-rows", height
        );

        columns[column] += height;
      });
    }

    let frame;

    function scheduleUpdate() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateLayout);
    }

    const observer = new ResizeObserver(scheduleUpdate);

    cards.forEach(card => observer.observe(card));

    window.addEventListener("resize", scheduleUpdate);

    updateLayout();
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initBookClubLayout
    );
  } else {
    initBookClubLayout();
  }
})();
// Automatically close calendar menu when event card closes

document.addEventListener("toggle", event => {
  const details = event.target;

  if (!details.matches(".book-club-session details")) return;

  if (!details.open) {
    const options = details.querySelector(
      ".book-club-calendar-options"
    );

    const button = details.querySelector(
      ".book-club-calendar"
    );

    if (options) {
      options.hidden = true;
    }

    if (button) {
      button.setAttribute("aria-expanded", "false");
    }
  }
}, true);