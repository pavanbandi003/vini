import rawStories from './stories.json';

export type Story = {
 id:string;
 category:string;
 kicker:string;
 title:string;
 summary:string;
 context:string;
 source:string;
 url:string;
 city?:string;
 read:string;
 art:string;
 color:string;
 why?:string;
 feedCategory?:string;
};

export const stories: Story[] = rawStories;
export const categories = ['For you', 'Local', 'Technology', 'Business', 'Science', 'Sports', 'Culture'];
export const cities = ['Chicago, IL', 'New York, NY', 'Los Angeles, CA', 'Austin, TX', 'Miami, FL', 'Seattle, WA'];
export function selectStories(category: string, savedOnly: boolean, saved: string[], city: string, query = '', collection: readonly Story[] = stories) {
 return collection.filter(s => (!savedOnly || saved.includes(s.id)) && (category === 'For you' || s.category === category) && (s.category !== 'Local' || s.city === city) && `${s.title} ${s.category} ${s.summary}`.toLowerCase().includes(query.toLowerCase().trim()));
}
