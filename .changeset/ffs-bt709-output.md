---
"@effing/ffs": patch
---

Fix the colours of rendered videos in browsers and on phones. FFS converted frames to YUV with FFmpeg's default BT.601 matrix and wrote no colour tags, so players decoded the video as BT.709 and every colour shifted, reds the most (a flat `#DB4050` played as `#E84F4E` in Chrome). Every conversion to YUV now uses BT.709, and the output is tagged BT.709 (`color_space`, `color_primaries` and `color_transfer`) in limited range, so the matrix and the tags always match. This covers every render: colour, image and video backgrounds, image layers and annies.

A video source without colour tags (an earlier FFS render, say) is read as BT.601, as FFmpeg reads it. Videos rendered before this release are untagged BT.601. To fix one without re-encoding, tag it:

```sh
ffmpeg -i in.mp4 -map 0 -c copy -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=6 out.mp4
```
