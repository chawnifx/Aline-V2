import type { ChannelItem, EpgProgram, IptvSourceConfig, SeriesItem, VodMovie } from '../types/iptv';

export const DEMO_SOURCE_ID = 'demo_jamrun_catalog';

export const DEMO_SOURCE_CONFIG: IptvSourceConfig = {
  id: DEMO_SOURCE_ID,
  name: 'JamRun Open Cinema & Live Demo',
  type: 'demo',
  url: 'builtin://jamrun-demo',
  channelCount: 6,
  createdAtMs: 1735689600000,
  updatedAtMs: 1735689600000,
};

export const DEMO_CHANNELS: ChannelItem[] = [
  {
    id: 'demo_ch_1',
    sourceId: DEMO_SOURCE_ID,
    name: 'Atlas Cinema 4K',
    group: 'Cinema',
    channelNumber: '101',
    streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
  },
  {
    id: 'demo_ch_2',
    sourceId: DEMO_SOURCE_ID,
    name: 'Maghreb Horizon Live',
    group: 'Documentary',
    channelNumber: '102',
    streamUrl: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8',
  },
  {
    id: 'demo_ch_3',
    sourceId: DEMO_SOURCE_ID,
    name: 'Studio One Sports HD',
    group: 'Sports',
    channelNumber: '103',
    streamUrl: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
  },
  {
    id: 'demo_ch_4',
    sourceId: DEMO_SOURCE_ID,
    name: 'Oceanic Discovery',
    group: 'Documentary',
    channelNumber: '104',
    streamUrl: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_16x9/bipbop_16x9_variant.m3u8',
  },
  {
    id: 'demo_ch_5',
    sourceId: DEMO_SOURCE_ID,
    name: 'Casablanca World News',
    group: 'News',
    channelNumber: '105',
    streamUrl: 'https://test-streams.mux.dev/pts_shift/master.m3u8',
  },
  {
    id: 'demo_ch_6',
    sourceId: DEMO_SOURCE_ID,
    name: 'Kids Theater Plus',
    group: 'Kids',
    channelNumber: '106',
    streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
  },
];

export const DEMO_MOVIES: VodMovie[] = [
  {
    id: 'demo_vod_1',
    sourceId: DEMO_SOURCE_ID,
    title: 'Tears of Steel',
    group: 'Sci-Fi',
    year: '2025',
    durationLabel: '12m',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
  },
  {
    id: 'demo_vod_2',
    sourceId: DEMO_SOURCE_ID,
    title: 'Sintel',
    group: 'Drama',
    year: '2024',
    durationLabel: '15m',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
  },
  {
    id: 'demo_vod_3',
    sourceId: DEMO_SOURCE_ID,
    title: 'Big Buck Bunny',
    group: 'Animation',
    year: '2025',
    durationLabel: '10m',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  },
  {
    id: 'demo_vod_4',
    sourceId: DEMO_SOURCE_ID,
    title: 'Elephants Dream',
    group: 'Thriller',
    year: '2026',
    durationLabel: '11m',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
  },
];

export const DEMO_SERIES: SeriesItem[] = [
  {
    id: 'demo_series_1',
    sourceId: DEMO_SOURCE_ID,
    title: 'Meridian Chronicles',
    group: 'Sci-Fi',
    year: '2025',
    description: 'Open-access anthology series.',
    episodes: [
      {
        id: 'demo_s1_e1',
        seasonNumber: 1,
        episodeNumber: 1,
        title: 'First Beacon',
        durationLabel: '14m',
        streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
      },
      {
        id: 'demo_s1_e2',
        seasonNumber: 1,
        episodeNumber: 2,
        title: 'Basalt Echo',
        durationLabel: '12m',
        streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
      },
    ],
  },
];

const PROGRAM_TEMPLATES: Record<string, Array<{ title: string; description: string; category: string }>> = {
  Cinema: [
    { title: 'Late Night Cinematheque', description: 'Restored 4K feature showcase.', category: 'Feature' },
    { title: 'Directors Guild Anthology', description: 'Independent shorts.', category: 'Cinema' },
  ],
  Documentary: [
    { title: 'Atlas Peaks & Valleys', description: 'High-altitude wildlife.', category: 'Nature' },
    { title: 'Coastal Observatories', description: 'Architecture and astronomy.', category: 'Science' },
  ],
  Sports: [
    { title: 'Matchday Live Studio', description: 'Tactical breakdown & highlights.', category: 'Football' },
    { title: 'Evening Sports Desk', description: 'Daily scores and fixtures.', category: 'Analysis' },
  ],
  News: [
    { title: 'Global Evening Briefing', description: 'Live regional headlines.', category: 'News' },
    { title: 'Maghreb Business Hour', description: 'Markets and technology updates.', category: 'Business' },
  ],
  Kids: [
    { title: 'Animated Theater Matinee', description: 'Family-friendly animation.', category: 'Animation' },
    { title: 'Curious Planet Lab', description: 'Science stories for kids.', category: 'Education' },
  ],
};

export function generateEpgForChannels(channels: ChannelItem[], referenceNowMs = Date.now()): EpgProgram[] {
  const hourMs = 60 * 60 * 1000;
  const baseHour = Math.floor(referenceNowMs / hourMs) * hourMs - hourMs;
  const programs: EpgProgram[] = [];

  channels.forEach((channel, chIndex) => {
    const templates = PROGRAM_TEMPLATES[channel.group] || PROGRAM_TEMPLATES.Cinema;
    for (let slot = 0; slot < 6; slot += 1) {
      const startMs = baseHour + slot * hourMs;
      const endMs = startMs + hourMs;
      const tpl = templates[(slot + chIndex) % templates.length];
      programs.push({
        id: `${channel.id}_epg_${slot}`,
        channelId: channel.id,
        title: tpl.title,
        description: tpl.description,
        startMs,
        endMs,
        category: tpl.category,
      });
    }
  });
  return programs;
}