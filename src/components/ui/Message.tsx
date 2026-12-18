export function Message({children,error=false}:{children:React.ReactNode;error?:boolean}){return <div className={`notice ${error?"error":""}`}>{children}</div>}
