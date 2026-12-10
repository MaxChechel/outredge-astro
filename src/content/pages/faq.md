---
slug: faq
title: Questions — outredge-system
description: How a page on this starter is made, edited and checked — answered once, in the content an editing agent works from.
label: Questions
ogImage: ../../assets/items/item-two.webp
eyebrow: Questions
heading: How a page is made here
lede: A page added as content is a file in src/content/pages/ — a hero and a list of typed sections. This one is the example.
actions:
  - label: Contact
    href: /contact
sections:
  - type: logos
    label: Marks drawn from src/assets/clients/
    logos:
      - { name: Mark One, slug: mark-one }
      - { name: Mark Two, slug: mark-two }
      - { name: Mark Three, slug: mark-three }
  - type: faq
    heading: Questions
    items:
      - question: Who edits this page?
        answer:
          - Anyone who can edit a Markdown file — or an agent working in Editing mode, which changes content and nothing else.
          - The words, the order of the sections and the buttons are all here. How each section is drawn is not.
      - question: What can a page be built from?
        answer:
          - The section types in src/schema/sections.ts. A page that needs one that is not there is a developer change, not an edit.
      - question: What stops a bad edit?
        answer:
          - The schema fails the build on a missing field, a description outside 50–160 characters, a reserved slug or a section type a page may not use.
          - Then the verify harness builds the site and checks what was built.
  - type: cta
    theme: light
    heading: Need a section that is not here?
    body: That is a developer change. Ask for it.
    actions:
      - label: Contact
        href: /contact
---
