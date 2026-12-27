import type { MetadataRoute } from 'next';

/** Lets students put the planner on their home screen */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CougarDegree', short_name: 'CougarDegree',
    description: 'Plan your University of Houston degree',
    start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#c8102e',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ],
    shortcuts: [{ name: 'My grades', url: '/my-grades' }, { name: 'Ask the catalog', url: '/ask' }]
  };
}
