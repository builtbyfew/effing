---
"@effing/ffs": patch
---

Fix the colours of rendered videos in browsers and on phones. FFS converted frames to YUV with FFmpeg's default BT.601 matrix and wrote no colour tags, so players decoded the video as BT.709 and every colour shifted, reds the most (a flat `#DB4050` played as `#E84F4E` in Chrome). Every conversion to YUV now uses BT.709, and the output is tagged BT.709 (`color_space`, `color_primaries` and `color_transfer`) in limited range, so the matrix and the tags always match. This covers every render: colour, image and video backgrounds, image layers and annies.

A video background with colour tags in its bitstream is converted from the matrix it names. An untagged H.264 or MPEG-4 video is read as BT.709, the way browsers and phones play HD video; an untagged HEVC, VP9 or ProRes video is still read as BT.601.

Videos rendered before this release are untagged BT.601. To fix one without re-encoding, tag it:

```sh
ffmpeg -i in.mp4 -map 0 -c copy -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=6 out.mp4
```

This is right for renders made from colours, images, annies and BT.601 videos. A render with a BT.709 video background passed that video's pixels through unconverted, so tagging it BT.601 shifts the colours of those segments; render it again instead.
