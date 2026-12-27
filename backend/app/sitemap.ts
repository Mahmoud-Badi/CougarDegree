import type { MetadataRoute } from 'next';
import { coursesOnMaps } from '@/lib/courseInfo';
import { degrees } from '@/lib/data';
import { courseUrl } from '@/lib/names';
import { SITE } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/my-grades', '/ask', '/about', ...degrees.map(d => `/major/${d.id}`), ...coursesOnMaps.map(courseUrl)].map(path => ({ url: SITE + path }));
}
