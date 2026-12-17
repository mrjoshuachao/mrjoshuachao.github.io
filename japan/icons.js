/*
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
// Original woodblock-style symbols alongside the Lucide utility icons.
const iconset={
 "House": "<path d=\"M4 11v9h16v-9M9.5 20v-6.5h5V20M3 20h18M6 11h12\"/><path stroke=\"none\" fill=\"currentColor\" d=\"M1 9Q5 9 11 2l1-1 1 1q6 7 10 7l-2 2Q16 10 12 5 8 10 3 11Z\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M5.4 13h2.5v4.6H5.4zM16.1 13h2.5v4.6h-2.5z\"/>",
 "CalendarDays": "<path d=\"M3 6h18v15H3zM7 3v5m10-5v5M3 10h18\"/><path stroke=\"none\" fill=\"currentColor\" d=\"M11 12h2v2h-2zm5 0h2v2h-2zM6 16.5h2v2H6zm5 0h2v2h-2zm5 0h2v2h-2z\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M5.5 12h3v3h-3z\"/>",
 "BookOpen": "<path d=\"M2 4q6-1 10 2 4-3 10-2v15q-5.5-1-10 2-4.5-3-10-2zM12 6v15M5 8q2-.2 4 1m-4 3q2-.2 4 1\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M15 4.6q1-1.2 4-1v9.7l-2.2-2-1.8 2z\"/>",
 "BookOpenText": "<path d=\"M2 5q6-1 10 2 4-3 10-2v14q-5-1-10 2-5-3-10-2zM12 7v14M5 10l4 1m-4 3 4 1M15 11l4-1m-4 5 4-1\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M14 2h5v6l-2.5-1.7L14 8z\"/>",
 "Bookmark": "<path d=\"M5 3h14v19l-7-5-7 5Z\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M12 6 15 10 12 13 9 10Z\"/>",
 "BookMarked": "<path d=\"M4 5q0-2 2-2h14v15H6a2 2 0 0 0 0 4h14M4 5v15M8 4v13\"/><path stroke=\"none\" fill=\"currentColor\" d=\"M1.5 6h5v2h-5zm0 6h5v2h-5z\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M12 2h5.5v11L15 11l-3 2z\"/>",
 "Bell": "<path d=\"M4 15c3-4 0-10 8-11 8 1 5 7 8 11H4ZM12 2v2m0 11v4\"/><path stroke=\"none\" fill=\"currentColor\" d=\"M3 14h18v2H3zm5-8h1v6H7z\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M10.5 17h3l.8 6-4-.5z\"/>",
 "Settings": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
 "Settings2": "<path d=\"M14 17H5\"/><path d=\"M19 7h-9\"/><circle cx=\"17\" cy=\"17\" r=\"3\"/><circle cx=\"7\" cy=\"7\" r=\"3\"/>",
 "MapPin": "<path d=\"M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M12 6.5 15.4 10 12 13.5 8.6 10Z\"/>",
 "Clock3": "<path d=\"M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6v6l4 3\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M11.8 9.8 14 12l-2.2 2.2L9.6 12z\"/>",
 "Volume2": "<path d=\"M3 9h4l5-5v16l-5-5H3ZM7 9v6\"/><path stroke=\"none\" fill=\"currentColor\" d=\"M15 7c4 2 4 8 0 10q2-5 0-10M18 3q9 9 0 18c4-6 4-12 0-18\"/>",
 "Play": "<path stroke=\"none\" fill=\"currentColor\" d=\"M5 3 21 12 5 21l.8-9z\"/>",
 "Pause": "<path stroke=\"none\" fill=\"currentColor\" d=\"M5 4h4v16H5zm10 0h4v16h-4z\"/>",
 "ArrowRight": "<path stroke=\"none\" fill=\"currentColor\" d=\"M1 11h15l-4-6 11 7-11 7 4-6H1l2-1z\"/>",
 "ArrowLeft": "<g transform=\"rotate(180 12 12)\"><path stroke=\"none\" fill=\"currentColor\" d=\"M1 11h15l-4-6 11 7-11 7 4-6H1l2-1z\"/></g>",
 "ChevronRight": "<path stroke=\"none\" fill=\"currentColor\" d=\"M7 3 18 12 7 21l1-4 6-5-6-5z\"/>",
 "ChevronLeft": "<g transform=\"rotate(180 12 12)\"><path stroke=\"none\" fill=\"currentColor\" d=\"M7 3 18 12 7 21l1-4 6-5-6-5z\"/></g>",
 "ChevronDown": "<g transform=\"rotate(90 12 12)\"><path stroke=\"none\" fill=\"currentColor\" d=\"M7 3 18 12 7 21l1-4 6-5-6-5z\"/></g>",
 "Check": "<path stroke=\"none\" fill=\"currentColor\" d=\"M2 12q2-3 5 0l2.5 3Q14 7 23 3q-7 6-13 17z\"/>",
 "CircleCheck": "<path d=\"M21 11a9 9 0 1 1-5-7\"/><path stroke=\"none\" fill=\"currentColor\" d=\"M6 11q1-2 3 0l2 2Q16 6 23 4q-6 5-12 13z\"/>",
 "CircleDashed": "<path d=\"M10.1 2.182a10 10 0 0 1 3.8 0\"/><path d=\"M13.9 21.818a10 10 0 0 1-3.8 0\"/><path d=\"M17.609 3.721a10 10 0 0 1 2.69 2.7\"/><path d=\"M2.182 13.9a10 10 0 0 1 0-3.8\"/><path d=\"M20.279 17.609a10 10 0 0 1-2.7 2.69\"/><path d=\"M21.818 10.1a10 10 0 0 1 0 3.8\"/><path d=\"M3.721 6.391a10 10 0 0 1 2.7-2.69\"/><path d=\"M6.391 20.279a10 10 0 0 1-2.69-2.7\"/>",
 "Headphones": "<path d=\"M3 14v-3a9 9 0 0 1 18 0v3M3 13l4-1v8l-3-1q-2-1-1-6Zm18 0-4-1v8l3-1q2-1 1-6Z\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M5 8q7-9 14 0l-2 1Q12 3 7 9Z\"/>",
 "PencilLine": "<path d=\"M11 11 19 2q2-1 3 2l-9 10ZM10 21h11\"/><path stroke=\"none\" fill=\"currentColor\" d=\"M7 20q-2 2-6 1 4 0 5-3Z\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M8 12q-2 1-2 4 0 3-4 4 9 1 10-5z\"/>",
 "PenLine": "<path d=\"M11 11 19 2q2-1 3 2l-9 10ZM10 21h11\"/><path stroke=\"none\" fill=\"currentColor\" d=\"M7 20q-2 2-6 1 4 0 5-3Z\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M8 12q-2 1-2 4 0 3-4 4 9 1 10-5z\"/>",
 "PenTool": "<path d=\"M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z\"/><path d=\"m18 13-1.375-6.874a1 1 0 0 0-.746-.776L3.235 2.028a1 1 0 0 0-1.207 1.207L5.35 15.879a1 1 0 0 0 .776.746L13 18\"/><path d=\"m2.3 2.3 7.286 7.286\"/><circle cx=\"11\" cy=\"11\" r=\"2\"/>",
 "NotebookPen": "<path d=\"M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4\"/><path d=\"M2 6h4\"/><path d=\"M2 10h4\"/><path d=\"M2 14h4\"/><path d=\"M2 18h4\"/><path d=\"M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z\"/>",
 "NotebookTabs": "<path d=\"M2 6h4\"/><path d=\"M2 10h4\"/><path d=\"M2 14h4\"/><path d=\"M2 18h4\"/><rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\"/><path d=\"M15 2v20\"/><path d=\"M15 7h5\"/><path d=\"M15 12h5\"/><path d=\"M15 17h5\"/>",
 "ListChecks": "<path d=\"M11 5h10m-10 7h10m-10 7h10\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M1 4 4 5 9 1 4 8Zm0 7 3 1 5-4-5 7Zm0 7 3 1 5-4-5 7Z\"/>",
 "ClipboardCheck": "<path d=\"M8 5H4v17h16V5h-4M8 9h8\"/><path stroke=\"none\" fill=\"currentColor\" d=\"M7 14l4 2 6-5-6 8z\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M8 2h8v5H8Z\"/>",
 "AudioLines": "<path d=\"M2 11v3m5-7v10m10-9v9m5-7v4\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M12 2q3 10 0 20-3-10 0-20Z\"/>",
 "RotateCcw": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>",
 "Undo2": "<path d=\"M9 14 4 9l5-5\"/><path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11\"/>",
 "Eraser": "<path d=\"M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21\"/><path d=\"m5.082 11.09 8.828 8.828\"/>",
 "Eye": "<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
 "EyeOff": "<path d=\"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49\"/><path d=\"M14.084 14.158a3 3 0 0 1-4.242-4.242\"/><path d=\"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143\"/><path d=\"m2 2 20 20\"/>",
 "Lightbulb": "<path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5\"/><path d=\"M9 18h6\"/><path d=\"M10 22h4\"/>",
 "X": "<path stroke=\"none\" fill=\"currentColor\" d=\"M4 3 12 10 19 3 21 5 14 12 21 20 20 21 12 14 4 21 3 19 10 12 3 5z\"/>",
 "Sparkles": "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>",
 "Repeat2": "<path d=\"m2 9 3-3 3 3\"/><path d=\"M13 18H7a2 2 0 0 1-2-2V6\"/><path d=\"m22 15-3 3-3-3\"/><path d=\"M11 6h6a2 2 0 0 1 2 2v10\"/>",
 "GraduationCap": "<path d=\"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z\"/><path d=\"M22 10v6\"/><path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\"/>",
 "Flag": "<path d=\"M5 22V2m1 2c5-5 10 3 15-1v12c-6 3-9-5-15-1\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M11 8a2.4 2.4 0 1 0 4.8 0 2.4 2.4 0 1 0-4.8 0\"/>",
 "Plane": "<path d=\"M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z\"/>",
 "Send": "<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\"/><path d=\"m21.854 2.147-10.94 10.939\"/>",
 "ExternalLink": "<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>",
 "CalendarPlus": "<path d=\"M16 19h6\"/><path d=\"M16 2v4\"/><path d=\"M19 16v6\"/><path d=\"M21 12.598V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8.5\"/><path d=\"M3 10h18\"/><path d=\"M8 2v4\"/>",
 "Download": "<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>",
 "Upload": "<path d=\"M12 3v12\"/><path d=\"m17 8-5-5-5 5\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/>",
 "Smartphone": "<rect width=\"14\" height=\"20\" x=\"5\" y=\"2\" rx=\"2\" ry=\"2\"/><path d=\"M12 18h.01\"/>",
 "Tablet": "<rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\" ry=\"2\"/><line x1=\"12\" x2=\"12.01\" y1=\"18\" y2=\"18\"/>",
 "SmartphoneNfc": "<rect width=\"7\" height=\"12\" x=\"2\" y=\"6\" rx=\"1\"/><path d=\"M13 8.32a7.43 7.43 0 0 1 0 7.36\"/><path d=\"M16.46 6.21a11.76 11.76 0 0 1 0 11.58\"/><path d=\"M19.91 4.1a15.91 15.91 0 0 1 .01 15.8\"/>",
 "Info": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>",
 "TriangleAlert": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/><path d=\"M12 9v4\"/><path d=\"M12 17h.01\"/>",
 "RefreshCw": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>",
 "Flame": "<path d=\"M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4\"/>",
 "CircleHelp": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3\"/><path d=\"M12 17h.01\"/>",
 "Target": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"6\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>",
 "ListFilter": "<path d=\"M2 5h20\"/><path d=\"M6 12h12\"/><path d=\"M9 19h6\"/>",
 "AlignLeft": "<path d=\"M21 5H3\"/><path d=\"M15 12H3\"/><path d=\"M17 19H3\"/>",
 "PanelsTopLeft": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M9 21V9\"/>",
 "ScrollText": "<path d=\"M15 12h-5\"/><path d=\"M15 8h-5\"/><path d=\"M19 17V5a2 2 0 0 0-2-2H4\"/><path d=\"M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3\"/>",
 "SquarePen": "<path d=\"M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7\"/><path d=\"M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z\"/>",
 "CircleArrowRight": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m12 16 4-4-4-4\"/><path d=\"M8 12h8\"/>",
 "Copy": "<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>",
 "CalendarCheck2": "<path d=\"M8 2v4\"/><path d=\"M16 2v4\"/><path d=\"M21 14V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8\"/><path d=\"M3 10h18\"/><path d=\"m16 20 2 2 4-4\"/>",
 "History": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/><path d=\"M12 7v5l4 2\"/>",
 "CircleUserRound": "<path d=\"M17.925 20.056a6 6 0 0 0-11.851.001\"/><circle cx=\"12\" cy=\"11\" r=\"4\"/><circle cx=\"12\" cy=\"12\" r=\"10\"/>",
 "MessageCircle": "<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\"/>",
 "MoreHorizontal": "<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>",
 "Menu": "<path d=\"M4 5h16\"/><path d=\"M4 12h16\"/><path d=\"M4 19h16\"/>",
 "Search": "<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>",
 "PencilRuler": "<path d=\"M13 7 8.7 2.7a2.41 2.41 0 0 0-3.4 0L2.7 5.3a2.41 2.41 0 0 0 0 3.4L7 13\"/><path d=\"m8 6 2-2\"/><path d=\"m18 16 2-2\"/><path d=\"m17 11 4.3 4.3c.94.94.94 2.46 0 3.4l-2.6 2.6c-.94.94-2.46.94-3.4 0L11 17\"/><path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/><path d=\"m15 5 4 4\"/>",
 "BadgeCheck": "<path d=\"M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z\"/><path d=\"m9 12 2 2 4-4\"/>",
 "CloudSnow": "<path d=\"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242\"/><path d=\"M8 15h.01\"/><path d=\"M8 19h.01\"/><path d=\"M12 17h.01\"/><path d=\"M12 21h.01\"/><path d=\"M16 15h.01\"/><path d=\"M16 19h.01\"/>",
 "MountainSnow": "<path d=\"m8 3 4 8 5-5 5 15H2L8 3z\"/><path d=\"M4.14 15.08c2.62-1.57 5.24-1.43 7.86.42 2.74 1.94 5.49 2 8.23.19\"/>",
 "Languages": "<path d=\"m5 8 6 6\"/><path d=\"m4 14 6-6 2-3\"/><path d=\"M2 5h12\"/><path d=\"M7 2h1\"/><path d=\"m22 22-5-10-5 10\"/><path d=\"M14 18h6\"/>",
 "SquareArrowOutUpRight": "<path d=\"M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6\"/><path d=\"m21 3-9 9\"/><path d=\"M15 3h6v6\"/>",
 "BookType": "<path d=\"M3 2.7h16v16H3zM7 22h15V7M6 8q5 .4 10-1M10 5q-1.6 6.5.5 11M13 9c-.5 3-5.9 8-7 5.2-1.7-4.3 11-7.2 10-1-.2 1.3-1.2 2.2-2.8 2.8\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M17 17h3v3h-3z\"/>",
 "FileText": "<path d=\"M4 2h12l4 5v15H4ZM15 3v5h5M8 9h3m-3 4h8m-8 4h4\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M14 15h4v4h-4z\"/>",
 "LibraryBig": "<rect width=\"8\" height=\"18\" x=\"3\" y=\"3\" rx=\"1\"/><path d=\"M7 3v18\"/><path d=\"M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z\"/>",
 "CalendarRange": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M16 2v4\"/><path d=\"M3 10h18\"/><path d=\"M8 2v4\"/><path d=\"M17 14h-6\"/><path d=\"M13 18H7\"/><path d=\"M7 14h.01\"/><path d=\"M17 18h.01\"/>",
 "CirclePlay": "<path d=\"M9 9.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997A1 1 0 0 1 9 14.996z\"/><circle cx=\"12\" cy=\"12\" r=\"10\"/>",
 "FileAudio": "<path d=\"M4 6.835V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2h-.343\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M2 19a2 2 0 0 1 4 0v1a2 2 0 0 1-4 0v-4a6 6 0 0 1 12 0v4a2 2 0 0 1-4 0v-1a2 2 0 0 1 4 0\"/>",
 "FolderOpen": "<path d=\"m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2\"/>",
 "Timer": "<line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\"/><line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\"/><circle cx=\"12\" cy=\"14\" r=\"8\"/>",
 "ArrowUpRight": "<path d=\"M7 7h10v10\"/><path d=\"M7 17 17 7\"/>",
 "TrainFront": "<path d=\"M8 3.1V7a4 4 0 0 0 8 0V3.1\"/><path d=\"m9 15-1-1\"/><path d=\"m15 15 1-1\"/><path d=\"M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z\"/><path d=\"m8 19-2 3\"/><path d=\"m16 19 2 3\"/>",
 "ListRestart": "<path d=\"M21 5H3\"/><path d=\"M7 12H3\"/><path d=\"M7 19H3\"/><path d=\"M12 18a5 5 0 0 0 9-3 4.5 4.5 0 0 0-4.5-4.5c-1.33 0-2.54.54-3.41 1.41L11 14\"/><path d=\"M11 10v4h4\"/>",
 "NotebookText": "<path d=\"M2 6h4\"/><path d=\"M2 10h4\"/><path d=\"M2 14h4\"/><path d=\"M2 18h4\"/><rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\"/><path d=\"M9.5 8h5\"/><path d=\"M9.5 12H16\"/><path d=\"M9.5 16H14\"/>",
 "SlidersHorizontal": "<path d=\"M10 5H3\"/><path d=\"M12 19H3\"/><path d=\"M14 3v4\"/><path d=\"M16 17v4\"/><path d=\"M21 12h-9\"/><path d=\"M21 19h-5\"/><path d=\"M21 5h-7\"/><path d=\"M8 10v4\"/><path d=\"M8 12H3\"/>",
 "BookA": "<path d=\"M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20\"/><path d=\"m8 13 4-7 4 7\"/><path d=\"M9.1 11h5.7\"/>",
 "Speech": "<path d=\"M8.8 20v-4.1l1.9.2a2.3 2.3 0 0 0 2.164-2.1V8.3A5.37 5.37 0 0 0 2 8.25c0 2.8.656 3.054 1 4.55a5.77 5.77 0 0 1 .029 2.758L2 20\"/><path d=\"M19.8 17.8a7.5 7.5 0 0 0 .003-10.603\"/><path d=\"M17 15a3.5 3.5 0 0 0-.025-4.975\"/>",
 "CircleDot": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/>",
 "Circle": "<circle cx=\"12\" cy=\"12\" r=\"10\"/>",
 "UserRound": "<circle cx=\"12\" cy=\"8\" r=\"5\"/><path d=\"M20 21a8 8 0 0 0-16 0\"/>",
 "ChevronsRight": "<path d=\"m6 17 5-5-5-5\"/><path d=\"m13 17 5-5-5-5\"/>",
 "CalendarClock": "<path d=\"M16 14v2.2l1.6 1\"/><path d=\"M16 2v4\"/><path d=\"M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5\"/><path d=\"M3 10h5\"/><path d=\"M8 2v4\"/><circle cx=\"16\" cy=\"16\" r=\"6\"/>",
 "Notebook": "<path d=\"M2 6h4\"/><path d=\"M2 10h4\"/><path d=\"M2 14h4\"/><path d=\"M2 18h4\"/><rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\"/><path d=\"M16 2v20\"/>",
 "CheckCheck": "<path d=\"M18 6 7 17l-5-5\"/><path d=\"m22 10-7.5 7.5L13 16\"/>",
 "Kana": "<path d=\"M3 2.7h16v16H3zM7 22h15V7M6 8q5 .4 10-1M10 5q-1.6 6.5.5 11M13 9c-.5 3-5.9 8-7 5.2-1.7-4.3 11-7.2 10-1-.2 1.3-1.2 2.2-2.8 2.8\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M17 17h3v3h-3z\"/>",
 "Torii": "<path d=\"M3 10h18M7 7l-1.5 14M17 7l1.5 14M4 21h4m8 0h4M12 6v4\"/><path stroke=\"none\" fill=\"currentColor\" d=\"M1 2.5Q12 5 23 2.5L21 6H3zM4 6h16v1H4z\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M9.8 11h4.4v5H9.8z\"/>",
 "CloudUpload": "<path d=\"M7 18H5Q1 18 2 14q0-3 4-4c0-9 13-9 13 0 5 1 5 8 0 8h-2M12 21V11\"/><path stroke=\"none\" fill=\"var(--seal,currentColor)\" d=\"M6 15l6-7 6 7-6-3z\"/>"
};
