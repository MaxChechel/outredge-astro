---
slug: how-an-edit-reaches-the-site
title: How an edit reaches the site
description: From a request in plain words to a merged pull request — the path every content change takes, and what checks it on the way.
date: 2026-12-08
cover:
  src: ../../assets/posts/arcs-dark.webp
  alt: Placeholder picture — concentric arcs on a darker grey ground
---

Every change to the words on this site is a pull request. Nothing is published
by saving a file: a person reads the preview and merges it.

## What an editor may change

The words live in Markdown files under `src/content/`. A page is a heading and
a list of sections, each one of a fixed set of types. A post is a file like
this one. Anything else — a component, a style, a new kind of section — is a
developer change.

## What checks it

Three checks run on every pull request:

1. **scope** fails a content change that touches anything but content.
2. **urls** fails a change that removes a page without a redirect.
3. **verify** builds the site and checks it: the schema, every page at seven
   widths, the keyboard, contrast and accessibility.

When all three pass and a person approves, the change can merge.
