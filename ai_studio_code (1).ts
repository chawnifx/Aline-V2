export type MediaType = 'live' | 'movie' | 'series';
export type Language = 'ar' | 'en';
export type NavSection = 'home' | 'live' | 'movies' | 'series' | 'favorites' | 'sources';

export interface IptvSourceConfig {
  id: string;
  name: string;
  type: 'demo' | 'm3u_url' | 'm3u_text' | 'xtream';
  url: string;
  username?: string;
  password?: string;
  channelCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ChannelItem {
  id: string;
  sourceId: string;
  name: string;
  logo?: string;
  group: string;
  streamUrl: string;
  tvgId?: string;
  channelNumber?: string;
  streamId?: number;
  isXtream?: boolean;
}

export interface VodMovie {
  id: string;
  sourceId: string;
  title: string;
  poster?: string;
  group: string;
  year?: string;
  durationLabel?: string;
  description?: string;
  streamUrl: string;
  streamId?: number;
}

export interface SeriesEpisode {
  id: string;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  durationLabel?: string;
  streamUrl: string;
  poster?: string;
}

export interface SeriesItem {
  id: string;
  sourceId: string;
  title: string;
  poster?: string;
  group: string;
  year?: string;
  description?: string;
  seriesId?: number;
  episodes: SeriesEpisode[];
}

export interface EpgProgram {
  id: string;
  channelId: string;
  title: string;
  description: string;
  startMs: number;
  endMs: number;
  category?: string;
}

export interface FavoriteRecord {
  mediaId: string;
  mediaType: MediaType;
  title: string;
  logo?: string;
  group?: string;
  streamUrl: string;
  sourceId: string;
  createdAtMs: number;
}

export interface WatchProgressRecord {
  mediaId: string;
  mediaType: MediaType;
  title: string;
  poster?: string;
  group?: string;
  streamUrl: string;
  sourceId: string;
  positionSec: number;
  durationSec: number;
  seasonNumber?: number;
  episodeNumber?: number;
  episodeTitle?: string;
  updatedAtMs: number;
}

export interface ActivePlayback {
  mediaId: string;
  mediaType: MediaType;
  title: string;
  subtitle?: string;
  poster?: string;
  group?: string;
  streamUrl: string;
  sourceId: string;
  resumePositionSec?: number;
  seasonNumber?: number;
  episodeNumber?: number;
  episodeTitle?: string;
  seriesId?: string;
}