export type PostStatus = 'published' | 'draft' | 'hidden' | 'sold';
export interface Listing {
 id: string; slug: string; title: string; type: string; price: number; area: number; address: string; region: string;
 content: string; images: string[]; legalImages: string[]; mapUrl: string; mapEmbed: string;
 phone: string; zalo: string; status: PostStatus; featured: boolean; views: number; created: string; updated: string;
}
export interface Settings { brand: string; tagline: string; intro: string; phone: string; zalo: string; logo: string; banner: string; analyticsToken: string }
export const defaultSettings: Settings = { brand: 'TVGĐN', tagline: 'Chọn đúng nơi. An tâm sống.', intro: 'Kết nối bạn với những bất động sản phù hợp. Thông tin rõ ràng, hình ảnh thực tế, đồng hành tận tâm.', phone: '', zalo: '', logo: '', banner: '', analyticsToken: '' };
