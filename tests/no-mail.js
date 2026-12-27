// A click on a mail address opens the mail program of this computer, even from a browser without a window.
// Here the click does all it does on the page, and stops before the mail program. For a page or a whole browser context, before it goes anywhere.
export const noMail = where =>
  where.addInitScript(() => {
    for (const kind of ['click', 'auxclick'])
      window.addEventListener(kind, event => event.target.closest?.('a[href^="mailto:" i]') && event.preventDefault(), true);
  });
