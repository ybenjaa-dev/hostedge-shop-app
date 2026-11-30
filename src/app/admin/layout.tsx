/** The admin and its sign-in are always left-to-right, whatever language the storefront is in. The script also fixes <html> so popovers rendered on <body> follow. */
export default function AdminDirectionLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.dir='ltr';document.documentElement.lang='en'" }} />
      <div dir="ltr" lang="en" className="contents">{children}</div>
    </>
  );
}
