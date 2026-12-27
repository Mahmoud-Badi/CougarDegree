import { majors } from '@/lib/data';

export const dynamic = 'force-static';

// The list of degrees, for the search box and the transcript page
export const GET = () => Response.json(majors);
