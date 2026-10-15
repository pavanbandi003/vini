import rawStories from './stories.json';
export type Story = typeof rawStories[number];
export const stories: Story[] = rawStories;
export const categories = ['For you', 'Local', 'Technology', 'Business', 'Science', 'Sports', 'Culture'];
export const cities = ['Chicago, IL', 'New York, NY', 'Los Angeles, CA', 'Austin, TX', 'Miami, FL', 'Seattle, WA'];
export function selectStories(category: string, savedOnly: boolean, saved: string[], city: string, query = '') {
 return stories.filter(s => (!savedOnly || saved.includes(s.id)) && (category === 'For you' || s.category === category) && (s.category !== 'Local' || s.city === city) && `${s.title} ${s.category} ${s.summary}`.toLowerCase().includes(query.toLowerCase().trim()));
}
