import { defaultSettings, type Listing } from './types';
// Isolated showroom data. Never written to production D1 or included in public API results.
const photo=(id:string,w=1000)=>`https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=85`;
export const heroPhoto=photo('photo-1600596542815-ffad4c1539a9',1800);
export const demoSettings={...defaultSettings,intro:'Từ tổ ấm đầu tiên đến một khoản đầu tư xứng đáng. Khám phá những bất động sản được chọn lọc, với thông tin minh bạch và sự đồng hành tận tâm.'};
const entries=[
 ['Nhà phố hiện đại, khoảng xanh riêng tư','Nhà phố',6.8e9,120,'Hòa Xuân, Đà Nẵng','Đà Nẵng','photo-1600585154340-be6161a56a0c',true],
 ['Căn hộ đón nắng, tầm nhìn sông Hàn','Căn hộ',3.25e9,78,'Sơn Trà, Đà Nẵng','Đà Nẵng','photo-1600607687920-4e2a09cf159d',true],
 ['Đất vườn yên bình bên triền đồi','Đất nền',2.4e9,250,'Hòa Vang, Đà Nẵng','Đà Nẵng','photo-1472396961693-142e6e269027',false],
 ['Biệt thự sân vườn, không gian nghỉ dưỡng','Biệt thự',12.5e9,320,'Cẩm Thanh, Hội An','Quảng Nam','photo-1613977257363-707ba9348227',true],
 ['Nhà phố 2 tầng, thuận tiện an cư','Nhà phố',4.2e9,95,'Thanh Khê, Đà Nẵng','Đà Nẵng','photo-1600047509807-ba8f99d2cdde',false],
 ['Căn hộ tối giản, trọn vẹn tiện nghi','Căn hộ',2.85e9,65,'Ngũ Hành Sơn, Đà Nẵng','Đà Nẵng','photo-1600210492486-724fe5c67fb0',false]
] as const;
export function createDemoPosts():Listing[]{return entries.map((e,i)=>({id:`demo-${i+1}`,slug:`bat-dong-san-mau-${i+1}`,title:e[0],type:e[1],price:e[2],area:e[3],address:e[4],region:e[5],images:[photo(e[6]),photo('photo-1600607687939-ce8a6c25118c'),photo('photo-1600566753086-00f18fb6b3ea')],legalImages:[],content:'Đây là bài đăng minh họa giao diện, không phải thông tin chào bán thực tế.\n\nMột không gian sống thoáng đãng, tràn ngập ánh sáng tự nhiên. Thiết kế hiện đại kết hợp khoảng xanh giúp mỗi ngày trở về đều thật bình yên.\n\nVị trí thuận tiện kết nối các tiện ích thiết yếu. Phòng khách rộng mở, các phòng ngủ riêng tư và khu vực sinh hoạt chung được bố trí hợp lý.\n\nKhi đăng bán thực tế, quản trị viên sẽ cập nhật đầy đủ thông tin pháp lý, hiện trạng, vị trí và số điện thoại liên hệ.',mapUrl:'https://www.google.com/maps?q=Da+Nang',mapEmbed:'https://www.google.com/maps?q=Da+Nang&output=embed',phone:'',zalo:'',status:i===4?'sold':'published',featured:e[7],views:0,created:new Date(Date.now()-i*86400000).toISOString(),updated:new Date().toISOString()}));}
