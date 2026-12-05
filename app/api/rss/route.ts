import { NextResponse } from 'next/server';
import { XMLParser } from 'fast-xml-parser';

const RSS_URL = 'https://anchor.fm/s/e5b6658/podcast/rss';

// เก็บแคชไว้ในหน่วยความจำ 1 ชั่วโมง แทนแคช 2MB ของ Next.js
let cachedData: any = null;
let lastFetched = 0;
const CACHE_DURATION = 3600 * 1000; // 1 ชั่วโมง

export async function GET() {
  try {
    const now = Date.now();
    if (cachedData && now - lastFetched < CACHE_DURATION) {
      return NextResponse.json(cachedData);
    }

    const res = await fetch(RSS_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error('ไม่สามารถดึงข้อมูล RSS Feed ได้');

    const xmlText = await res.text();
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
    });

    const parsed = parser.parse(xmlText);
    const channel = parsed.rss.channel;
    const rawItems = Array.isArray(channel.item) ? channel.item : [channel.item];

    const episodes = rawItems.map((item: any, index: number) => {
      const guid = typeof item.guid === 'object' ? item.guid['#text'] : item.guid;

      return {
        id: guid || `ep-${index + 1}`,
        title: item.title || 'ไม่มีชื่อตอน',
        description: item.description || '',
        pubDate: item.pubDate || '',
        duration: item['itunes:duration'] || '',
        audioUrl: item.enclosure?.['@_url'] || '',
        coverUrl: item['itunes:image']?.['@_href'] || channel['itunes:image']?.['@_href'] || '',
      };
    });

    cachedData = {
      podcastTitle: channel.title,
      totalEpisodes: episodes.length,
      episodes,
    };
    lastFetched = now;

    return NextResponse.json(cachedData);
  } catch (error) {
    return NextResponse.json(
      { error: 'ดึงข้อมูลไม่สำเร็จ กรุณาตรวจสอบลิงก์ RSS อีกครั้ง' },
      { status: 500 }
    );
  }
}