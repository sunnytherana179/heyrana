---
title: DXF Opener, a free DXF viewer for web and Windows
description: A free, private DXF viewer that runs in your browser or as a small Windows app. Open, measure and inspect drawings with no upload and no sign-up.
date: 2026-12-10
tags: [project, dxf, launch]
---
I deal with DXF files a lot, and I wanted one thing: double-click a file and see it, measure it, and move on. Most free options are either heavy CAD installs or websites that want you to upload the drawing first.

So I built **DXF Opener**, my first project on this site.

[Open the web app](/dxf) · [Download for Windows](/downloads/dxf-opener.exe)

## What it does

- Opens ASCII DXF files and draws lines, polylines with arcs, circles, arcs, ellipses, splines, text and blocks, including rotated and scaled copies of blocks.
- Pan and zoom with the mouse or a touch screen, and fit the drawing to the window.
- Shows the drawing's overall width and height, its units, and every layer, which you can switch on and off.
- Measures distance between two points, snapping to corners and line ends.
- Saves what you see as a PNG.

## Private by design

The web app reads the file inside your browser. Nothing is uploaded, nothing is stored, and there is no sign-up. The Windows app does the same thing offline: it is a small program that shows the same viewer in your browser from your own computer, and it closes itself when you close the tab.

## Honest limits

- ASCII DXF only. Binary DXF and DWG files are not supported, so save as DXF first.
- Hatches, leaders and 3D solids are not drawn. The panel lists anything it skipped.
- The Windows app is not code-signed yet, so Windows may show a SmartScreen warning the first time. Choose "More info", then "Run anyway". The page lists the file's SHA-256 so you can check it.

## How it's built

A small DXF parser with no dependencies draws to a canvas, and a tiny Go program wraps it into one `.exe`. The whole thing is a few dozen kilobytes, in the same plain, fast style as the rest of this site. The source is in the [heyrana repo on GitHub](https://github.com/sunnytherana179/heyrana).

If a file doesn't open correctly, send it to me and I'll fix the parser.
