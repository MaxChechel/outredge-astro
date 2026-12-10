---
slug: sections
title: Sections — outredge-system
description: Every section type a page on this starter can be built from, drawn once each — the example a new page copies its shape from.
label: Sections
eyebrow: Sections
heading: Every section a page can use
lede: Each band below is one section type from src/schema/sections.ts, written in this page's front matter. Copy the one a page needs.
sections:
  - type: prose
    heading: Long-form text is the page's own body
    lede: A prose section has no text of its own. It draws the Markdown written below the page's front matter, here.
  - type: split
    eyebrow: split
    heading: Words beside a picture
    body:
      - The words come first on a phone and in the document; on a wide screen the picture sits beside them, on the side the entry names.
      - Every picture has alt text that says what is in it. This one is a placeholder, and says so.
    actions:
      - label: Read the questions
        href: /faq
      - label: Or write to us
        href: /contact
        style: link
    image:
      src: ../../assets/items/item-one.webp
      alt: Placeholder picture — concentric arcs on a darker grey ground
  - type: features
    theme: dark
    eyebrow: features
    heading: What every page gets
    lede: Short points in a grid, each a title and a sentence. No boxes; a rule across the top of each. This band also sets theme dark, which any section but the closing call to action can.
    features:
      - title: A strict schema
        body: A missing field, a misspelled key or a description of the wrong length fails the build and names it.
      - title: Its own address
        body: A page's slug is its URL, and a renamed or removed one needs a redirect before the change can merge.
      - title: The sitemap and llms.txt
        body: Both list every indexable page, from the same entries, so neither can drift from the site.
      - title: Seven widths
        body: Every page is swept from 320 to 1440 pixels for overflow, headings and images.
      - title: The keyboard and axe
        body: Every control is reached with real Tab presses, and axe-core runs at two widths.
      - title: A person merges it
        body: An edit is a pull request with a preview. Nothing is published until someone reviews it.
  - type: stats
    eyebrow: stats
    heading: Checked on every change
    stats:
      - value: '7'
        label: Widths every page is swept at
      - value: '4.5:1'
        label: Least contrast for any text
      - value: '1'
        label: h1 on every page
      - value: 50–160
        label: Characters in a description
  - type: cards
    eyebrow: cards
    heading: Cards written on the page
    lede: Unlike the items on the home page, these come from this entry, not a collection. A picture and a link are optional.
    cards:
      - title: Change the words
        body: Every word on the site is in a content file. Edit it, and the preview shows the change.
        image:
          src: ../../assets/items/item-two.webp
          alt: Placeholder picture — concentric arcs on a pale ground
        link:
          label: How editing works
          href: /faq
      - title: Add a page
        body: A new file in src/content/pages/ with a slug is a new page, built from these sections.
        image:
          src: ../../assets/items/item-three.webp
          alt: Placeholder picture — concentric arcs on a mid-grey ground
      - title: Ask for a new section
        body: A section that is not on this page is a developer change, not an edit.
        link:
          label: Contact
          href: /contact
  - type: split
    eyebrow: split, picture first
    heading: The picture can sit on either side
    body:
      - imageSide is start or end. Two splits in a row read best when they alternate.
    image:
      src: ../../assets/items/item-three.webp
      alt: Placeholder picture — concentric arcs on a mid-grey ground
    imageSide: start
  - type: quote
    quote: A check whose red path has never run is an assertion about the harness, not about the code.
    attribution: AGENTS.md
    source: the agent operating contract
  - type: items
    eyebrow: items
    heading: Cards from their own collection
    lede: An items section lists every entry in src/content/items/ as a card, in its order. The words on each card are written in the item, not on this page.
  - type: logos
    label: logos — marks drawn from src/assets/clients/
    logos:
      - { name: Mark One, slug: mark-one }
      - { name: Mark Two, slug: mark-two }
      - { name: Mark Three, slug: mark-three }
  - type: faq
    eyebrow: faq
    heading: Questions and answers
    items:
      - question: Where are the answers written?
        answer:
          - In the page's front matter, one entry per question. Each answer is one or more paragraphs.
      - question: Does a question need a script to open?
        answer:
          - No. Each one is a native disclosure, and it opens with the keyboard and without JavaScript.
  - type: cta
    eyebrow: cta
    heading: Need a section that is not here?
    body: That is a developer change. Ask for it.
    actions:
      - label: Contact
        href: /contact
---

This text is the page's body: ordinary Markdown below the front matter. It is
drawn where the `prose` section stands in the list, at the reading measure.

### What a body may hold

- Paragraphs, and subheadings: `###` under a section heading like this one,
  `##` when the section has none.
- Lists, **bold**, *italic* and `inline code`.
- Links to other pages, like [the questions](/faq).

A picture goes in a split or cards section instead, and HTML written into a
body fails the build, naming the tag.
