// 隐私说明和使用说明。写的是这个 app 现在实际在做的事；功能变了，这一页要跟着改。
import { screenLine } from '../lib/screen';
import { Header } from '../components/Parts';
import { SAFE_TTL_DAYS } from '../lib/safe';
import { useNav } from '../nav';

export const ABOUT_UPDATED = '2027 年 1 月 2 日';

export function About({ parent = false }: { parent?: boolean }) {
  const nav = useNav();
  return (
    <div className={'screen' + (parent ? ' parent' : '')}>
      <Header title="隐私和使用说明" sub={`更新于 ${ABOUT_UPDATED}`} />
      <div className="scroll about">
        <div className="card pad">
          <span className="card-title">留学路线 SeaSync · 先说最要紧的</span>
          <span>不注册也能用。我们收不到你的真实姓名、手机号和证件号码，也不记录你的位置。不登录时，大部分内容只存在你自己的手机上；只有你主动把链接发给爸妈时，你选的那几项才会存到服务器；在 iPhone 上点“放进手机日历”时，那几个日子会在服务器上停几分钟，然后删掉。你可以选择登录账号，登录后你填的内容会存一份到账号里，只有你能看；填 8843 报税表和写邮件时填的名字、地址、公司除外，登录了也不上传。</span>
        </div>

        <section>
          <div className="section-head"><h2>不登录时，只存在你手机上的</h2></div>
          <div className="card pad">
            <ul className="plain-list">
              <li>学校、毕业日期、走到哪一站、每一小步是哪天办的、跳过了哪几站、盖过的章</li>
              <li>“工具”里填的东西：你点过哪几件事、怎么回答的、每一步哪天办的，证件的日期，工作的起止日期，读研申请的项目，报税时答的两句（有没有收入、哪一年来的）</li>
            </ul>
            <span>在浏览器里出票、再放到主屏幕时，票是直接从浏览器带到图标里的，或者由你自己复制过去，都不经过服务器。</span>
            <span className="small muted">不登录时，这些不会上传，只有一个例外：在 iPhone 上点“放进手机日历”，见下面。不管登不登录，“工具”里填的东西都不会发给爸妈。</span>
          </div>
        </section>

        <section>
          <div className="section-head"><h2>不管登不登录，都只在自己手机上的</h2></div>
          <div className="card pad">
            <ul className="plain-list">
              <li><b>8843 报税表：</b>名字、国内和美国的地址、出入境的日子。用来替你把表排好，不上传，不进账号，爸妈看不到。护照号和 SSN 我们不问，打印以后自己手写。算“工资里多扣了一笔”时写的工资，不会存下来。</li>
              <li><b>现成的邮件里填的几个空：</b>你和爸妈的名字、专业、公司、职位、老师的名字、新地址，和勾过的材料。用来替你把邮件写好，不上传，不进账号，爸妈看不到。点“用邮件打开”，是在你自己的邮件 app 里打开，由你自己发。</li>
              <li><b>爸妈的清单：</b>爸妈放进清单的事、勾了哪几样，只在爸妈自己的手机上。孩子看不到，我们也看不到。</li>
            </ul>
          </div>
        </section>

        <section>
          <div className="section-head"><h2>会存到服务器的</h2></div>
          <div className="card pad">
            <span><b>把链接发给爸妈时：</b>学校、现在走到哪一站，以及路线是不是“毕业后继续读书”（读的是本科还是研究生不会发）。你跳过的站，在爸妈那边不显示。另外这几项要你自己打开才有：截止日期和进度、你选择告诉爸妈的好消息、报平安的时间、照片和那句话。</span>
            <span><b>登录账号时（可选）：</b>你的邮箱、你自己起的用户名（不用真名），以及上面那一栏里的全部内容，包括“工具”里填的日期和进度。用来在换手机、重装之后恢复。密码由 Supabase 的登录服务保存，存的是加密后的结果，我们看不到你的密码。注册不验证邮箱，我们也不会给你发邮件。</span>
            <span><b>在 iPhone 或 iPad 上点“放进手机日历”时：</b>要提醒的那几个日子，和每个日子是什么事（比如“递交 I-765”“护照到期”“某某学校申请截止”）。iPhone 只肯从网址上打开日历文件，所以要先传到服务器，换成一个别人猜不到的网址。最多 10 分钟就自动删掉，里面没有你的名字和账号。安卓和电脑上直接下载，不经过服务器。</span>
            <span><b>报告内容过时或提意见时：</b>你写的那段话，和你附上的网址。不带任何能认出你的信息，所以请不要在里面写个人信息。</span>
            <span><b>页面出错、你点了“告诉我们”时：</b>错在哪里、是哪一版、手机是不是 iPhone、屏幕多大。不带你填的内容；你不点就不会发。</span>
            <span><b>防止被人刷：</b>保存分享、传照片、发报告、放进日历都有每天的次数上限。为了数次数，服务器会记一串当天有效的指纹（由网络地址算出来，还原不回去），第三天自动清掉。我们不保存你的网络地址。</span>
            <span className="small muted">服务器用的是 Supabase，机房在日本东京。我们存的不是链接本身，而是它算出来的一串指纹，所以只有拿到链接的人才打得开。</span>
          </div>
        </section>

        <section>
          <div className="section-head"><h2>天气从哪来</h2></div>
          <div className="card pad"><span>爸妈那一版会显示学校所在城市的天气。手机直接向美国国家气象局要，发过去的只有是哪座城市，没有孩子和爸妈的任何信息。和打开任何网站一样，气象局能看到那台手机的网络地址。几点了是手机自己算的，不联网。</span></div>
        </section>

        <section>
          <div className="section-head"><h2>谁能看到</h2></div>
          <div className="card pad"><span>拿到链接的人都能看到你分享的那几项，所以链接只发给你想让他看的人。没分享的内容，在爸妈那边不会出现，也不会提示“有一项没分享”。</span></div>
        </section>

        <section>
          <div className="section-head"><h2>怎么删</h2></div>
          <div className="card pad">
            <ul className="plain-list">
              <li>“家人”里点“让这个链接失效”：服务器上那一份立刻清空，链接再也打不开。</li>
              <li>报平安的时间、照片和那句话：超过 {SAFE_TTL_DAYS} 天后，爸妈那边不再显示；下一次有人打开链接时，服务器上的也一并删掉。</li>
              <li>8843 报税表：在“工具”里删掉“报税”这件事，填过的表一起删。</li>
              <li>邮件里填的几个空：点那个空就能改。想全部清掉，用下面的“删除我的数据”。</li>
              <li>爸妈的清单：在清单里往左滑，就删掉。</li>
              <li>放进手机日历时经过服务器的那几个日子：最多 10 分钟就自动删掉，不用你管。手机日历里的那几条，要在日历里自己删。</li>
              <li>“我的”里点“删除我的数据”：先让链接失效，再清空这台手机上的全部内容。从浏览器放到主屏幕的图标，自己还带着放上去那天的票（不会再显示出来），把图标也删掉，它就没了。</li>
              <li>“我的”→“账号”里点“删除账号”：账号和账号里存的那一份一起删掉。</li>
            </ul>
          </div>
        </section>

        <section>
          <div className="section-head"><h2>我们不做的事</h2></div>
          <div className="card pad">
            <ul className="plain-list">
              <li>不放广告，不用第三方的统计工具。</li>
              <li>不把你的内容卖给或交给别人。</li>
              <li>照片上传之前，会去掉它自带的拍摄地点和手机型号。但画面里能看出在哪的话，看照片的人也看得出。</li>
              <li>不会向你或爸妈要钱、要银行信息。有人用我们的名义要，那不是我们。</li>
            </ul>
            <span className="small muted">页面放在 GitHub Pages，分享的内容和账号放在 Supabase。这两家服务会按它们自己的规则记录访问时的技术信息，比如 IP 地址；我们不用这些信息来辨认是谁。</span>
          </div>
        </section>

        <section>
          <div className="section-head"><h2>使用说明</h2></div>
          <div className="card pad">
            <ul className="plain-list">
              <li><b>这是测试版。</b>内容可能有错，功能也可能调整。发现不对的地方，请告诉我们。</li>
              <li><b>不是法律意见。</b>这里的内容整理自官方页面，带来源和核对日期。具体怎么办，以学校国际学生办公室和官方页面为准；重要的决定请先问学校或移民律师。</li>
              <li><b>日期和天数是估算。</b>倒计时、失业天数、“我的计划”里的日子都是按通用规则算的，不能代替官方的记录。</li>
              <li><b>不是税务意见。</b>8843 表是按你填的内容排好的，寄出去之前自己再对一遍。</li>
              <li><b>和学校、政府没有关系。</b>这不是任何学校或政府机构的官方产品。</li>
              <li><b>你决定分享什么。</b>照片里有别人的话，请先问过对方。</li>
            </ul>
          </div>
        </section>

        {!parent && <button className="outline pressable" onClick={() => nav.push({ name: 'report', place: '意见和建议' })}>给我们提意见</button>}
        <p className="footnote">这一页写的是这个 app 现在实际在做的事。以后有变化，会先改这一页，并更新上面的日期。</p>
        <p className="footnote" style={{ fontFamily: 'var(--mono)', userSelect: 'text' }}>{screenLine()} · {__BUILD__}</p>
      </div>
    </div>
  );
}
