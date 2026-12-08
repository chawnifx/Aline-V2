import type { ChannelItem, SeriesEpisode, SeriesItem, VodMovie } from '../types/iptv';

export interface ParsedPlaylist {
  channels: ChannelItem[];
  movies: VodMovie[];
  series: SeriesItem[];
}

export function sanitizeStreamUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1024) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function makeSafeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
  return cleaned || `item_${Math.abs(hashString(raw))}`;
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

function extractAttr(line: string, attrName: string): string | undefined {
  const regex = new RegExp(`${attrName}="([^"]*)"`, 'i');
  const match = line.match(regex);
  return match?.[1]?.trim() || undefined;
}

function classifyEntry(url: string, group: string, title: string): 'live' | 'movie' | 'series' {
  const lowerUrl = url.toLowerCase();
  const lowerGroup = group.toLowerCase();
  const lowerTitle = title.toLowerCase();

  if (
    lowerUrl.includes('/series/') ||
    lowerGroup.includes('series') ||
    lowerGroup.includes('مسلسلات') ||
    /s\d{1,2}\s*e\d{1,2}/i.test(lowerTitle)
  ) {
    return 'series';
  }

  if (
    lowerUrl.includes('/movie/') ||
    lowerUrl.endsWith('.mp4') ||
    lowerUrl.endsWith('.mkv') ||
    lowerUrl.endsWith('.avi') ||
    lowerGroup.includes('vod') ||
    lowerGroup.includes('movie') ||
    lowerGroup.includes('cinema') ||
    lowerGroup.includes('أفلام')
  ) {
    return 'movie';
  }

  return 'live';
}

export function parseM3uContent(rawText: string, sourceId: string): ParsedPlaylist {
  const lines = rawText.split(/\r?\n/);
  const channels: ChannelItem[] = [];
  const movies: VodMovie[] = [];
  const seriesMap = new Map<string, SeriesItem>();

  let currentMeta: {
    title: string;
    logo?: string;
    group: string;
    tvgId?: string;
    channelNumber?: string;
  } | null = null;

  let index = 0;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const commaIdx = line.indexOf(',');
      const attrPart = commaIdx >= 0 ? line.slice(0, commaIdx) : line;
      const titlePart = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : 'Untitled Stream';

      const tvgName = extractAttr(attrPart, 'tvg-name');
      const tvgLogo = extractAttr(attrPart, 'tvg-logo');
      const groupTitle = extractAttr(attrPart, 'group-title') || 'General';
      const tvgId = extractAttr(attrPart, 'tvg-id');
      const tvgChno = extractAttr(attrPart, 'tvg-chno');

      currentMeta = {
        title: (titlePart || tvgName || 'Untitled Stream').slice(0, 150),
        logo: tvgLogo ? sanitizeStreamUrl(tvgLogo) ?? undefined : undefined,
        group: groupTitle.slice(0, 75),
        tvgId,
        channelNumber: tvgChno,
      };
      continue;
    }

    if (line.startsWith('#EXTGRP:') && currentMeta) {
      currentMeta.group = line.slice('#EXTGRP:'.length).trim().slice(0, 75) || currentMeta.group;
      continue;
    }

    if (line.startsWith('#')) continue;

    const safeStream = sanitizeStreamUrl(line);
    if (!safeStream) {
      currentMeta = null;
      continue;
    }

    index += 1;
    const meta = currentMeta ?? { title: `Stream ${index}`, group: 'General' };
    const itemId = makeSafeId(`${sourceId}_${index}_${meta.title}`);
    const kind = classifyEntry(safeStream, meta.group, meta.title);

    if (kind === 'movie') {
      movies.push({
        id: itemId,
        sourceId,
        title: meta.title,
        poster: meta.logo,
        group: meta.group,
        streamUrl: safeStream,
      });
    } else if (kind === 'series') {
      const epMatch = meta.title.match(/^(.*?)\s*S(\d{1,2})\s*E(\d{1,2})/i);
      const seriesTitle = (epMatch?.[1] || meta.title).trim();
      const seasonNum = epMatch ? Number(epMatch[2]) : 1;
      const episodeNum = epMatch ? Number(epMatch[3]) : 1;
      const seriesKey = makeSafeId(`${sourceId}_series_${seriesTitle}`);

      const ep: SeriesEpisode = {
        id: itemId,
        seasonNumber: seasonNum,
        episodeNumber: episodeNum,
        title: meta.title,
        streamUrl: safeStream,
        poster: meta.logo,
      };

      const existing = seriesMap.get(seriesKey);
      if (existing) {
        existing.episodes.push(ep);
      } else {
        seriesMap.set(seriesKey, {
          id: seriesKey,
          sourceId,
          title: seriesTitle,
          poster: meta.logo,
          group: meta.group,
          episodes: [ep],
        });
      }
    } else {
      channels.push({
        id: itemId,
        sourceId,
        name: meta.title,
        logo: meta.logo,
        group: meta.group,
        streamUrl: safeStream,
        tvgId: meta.tvgId,
        channelNumber: meta.channelNumber ?? String(channels.length + 1),
      });
    }

    currentMeta = null;
  }

  return { channels, movies, series: Array.from(seriesMap.values()) };
}