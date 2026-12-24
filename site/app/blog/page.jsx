import List from '../List'
export const metadata={alternates:{canonical:'/blog'},title:'Блог'}
export const dynamic='force-dynamic'
export default function Blog(){return <><h1>Блог</h1><List all/></>}
