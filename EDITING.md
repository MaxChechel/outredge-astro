# Editing your site

This is for the people who look after the words and pictures on
[PROJECT: replace — the site's name and address]. You do not need to know how
the site is built. Most changes take a sentence to ask for and a minute to
check.

## How a change happens

1. **Ask Claude for it in plain words**, the way you would ask a colleague:
   "Change the phone number on the contact page to …", "Add a post about our
   new opening hours", "Replace the photo on the second card with this one."
   [PROJECT: replace — where your team talks to Claude about the site.]
2. **Claude makes the change as a proposal**, called a pull request. Nothing
   is on the live site yet.
3. **Checks run on the proposal by themselves**, and a **preview** of the
   whole site with your change appears. The link is posted on the pull
   request after a few minutes.
4. **A person on your team opens the preview and reads it.** Look at the page
   you changed, and at any other page that says the same thing.
5. **If it looks right, merge it.** The live site updates a few minutes
   later. If it does not look right, say what is wrong on the pull request,
   or ask Claude again. Nothing reaches the site until someone merges.

Claude never publishes anything itself and never merges its own proposal.
That step is always a person.

## What you can change this way

- **Any words on any page**: headings, paragraphs, button labels, questions
  and answers, the text in the menus and footer.
- **New pages**, built from the kinds of section the site already has
  (a page of questions, a guide, a landing page), and adding them to the menu.
- **Posts**: write a new one, correct one, or change its date or picture.
- **Items** (the cards in the list) — add one, change one, remove one.
  [PROJECT: replace — what the items are on this site: products, services,
  case studies.]
- **Pictures**: swap one for another, with a short description of what is in
  it. People who cannot see the picture hear that description.
- **Page addresses** — rename one, or remove a page. The old address keeps
  working and sends visitors to the right place.
- **What search engines show**: each page's title and the short description
  under it.

## A new kind of section

If a page needs a kind of section the site does not have yet (a numbered
process, a timeline, a price table), Claude can add one, built only from the
parts the site already uses. That proposal is different in two ways: it opens
as a draft, and it cannot be merged until [PROJECT: replace — the design
owner: whoever owns how the site looks] has opened the preview and approved
how the new section looks. `/sections` shows every kind of section the site
has, the new one included.

## What needs a developer

Claude will tell you plainly when a request is one of these, and say what
would have to change. It will not try to fake it with the wrong kind of
section.

- A new layout, or a section that needs something the site does not have
  yet: a new colour or size, an animation, a carousel. Claude will say so.
- Forms, and anything else that does something when it is clicked.
- Colours, fonts, spacing, and how things look in general.
- Videos. They are stored with the hosting, not with the words.
  [PROJECT: replace — or delete this line if the site has no videos.]
- Anything about the domain, hosting or email.

For those, contact [PROJECT: replace — the developer, and how to reach them].

## Your voice

Claude writes in the voice your brand file describes: how the site sounds,
the words you always use and the ones you never do, and what your pictures
show. Your team owns that file, and changing it is a request like any other:
"Add a rule: we say 'clients', never 'customers'." Every change Claude makes
after that follows the new rule.

## Things Claude will ask you about

- **Facts.** Prices, figures, dates, names, certifications: anything a reader
  could hold you to. Claude will not make these up. If your request needs one
  you did not give, it will ask.
- **Picture descriptions**, when it cannot tell what matters in a photo.
- **Which one you meant**, when two things on the site could match what you
  said.

If Claude had to decide something you did not say, it lists it in the pull
request so you can check it.

## When a check fails

The checks are there so that a mistake cannot reach the site. A failed check
on a pull request means the proposal is not finished yet. It does not mean
anything is broken on the live site. Usually Claude fixes it on the same pull
request: a description that is too long, a missing picture description, an
address that was removed without saying where it goes now. If a check stays
red and you are not sure why, send the link to [PROJECT: replace — the
developer].

## Limits worth knowing

- **Search descriptions are 50 to 160 characters.** Shorter says too little,
  and search engines cut off anything longer.
- **Every piece of text has a maximum length.** Short ones that sit in a
  fixed place (headings, button labels, menu links, card titles) have tight
  limits, because the design is drawn for them. Paragraphs and answers have
  generous ones. If a change goes over, the check names the place and the
  limit.
- **Under the limit, the layout is still drawn for the copy it has.** A
  paragraph three times longer will still work, and may not look the way it
  was designed to.
- **The menu at the top fits about four short links.** A longer menu fails a
  check; some links can move into a group or the footer.
- **When something changes, it may be written in more than one place.** Claude
  searches the whole site for it, but you know where you have said it.
