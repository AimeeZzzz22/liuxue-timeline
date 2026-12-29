export function Soon({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="screen">
      <div className="scroll">
        <header className="home-head"><div><h1>{title}</h1></div></header>
        <div className="card pad">
          <span className="card-title">这一页还在做</span>
          {lines.map((l) => <span key={l}>{l}</span>)}
        </div>
      </div>
    </div>
  );
}
