import type { Brief } from "../src/brief.ts";
import { barChart } from "./bar-chart.ts";
import { beatCuts } from "./beat-cuts.ts";
import { captions } from "./captions.ts";
import { cardFlip } from "./card-flip.ts";
import { chat } from "./chat.ts";
import { countUp } from "./count-up.ts";
import { eventPoster } from "./event-poster.ts";
import { listingVideo } from "./listing-video.ts";
import { lowerThird } from "./lower-third.ts";
import { nameBadge } from "./name-badge.ts";
import { openingHours } from "./opening-hours.ts";
import { patternLoop } from "./pattern-loop.ts";
import { photoCaption } from "./photo-caption.ts";
import { productCard } from "./product-card.ts";
import { productPromo } from "./product-promo.ts";
import { quoteCard } from "./quote-card.ts";
import { slideshowMusic } from "./slideshow-music.ts";
import { standings } from "./standings.ts";
import { ticker } from "./ticker.ts";
import { topList } from "./top-list.ts";

export const briefs: Record<string, Brief> = {
  "bar-chart": barChart,
  "beat-cuts": beatCuts,
  captions: captions,
  "card-flip": cardFlip,
  chat: chat,
  "count-up": countUp,
  "event-poster": eventPoster,
  "listing-video": listingVideo,
  "lower-third": lowerThird,
  "name-badge": nameBadge,
  "opening-hours": openingHours,
  "pattern-loop": patternLoop,
  "photo-caption": photoCaption,
  "product-card": productCard,
  "product-promo": productPromo,
  "quote-card": quoteCard,
  "slideshow-music": slideshowMusic,
  standings: standings,
  ticker: ticker,
  "top-list": topList,
};
