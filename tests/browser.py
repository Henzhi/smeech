"""Offline end-to-end checks in a temporary Edge profile, for the packaged HTML."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
URL=(ROOT/'index.html').as_uri()
CAP=ROOT/'tests'/'captures'
CAP.mkdir(exist_ok=True)
errors=[]
def open_app(browser,w=1440,h=930,mobile=False,init=None):
    p=browser.new_page(viewport=dict(width=w,height=h),is_mobile=mobile,has_touch=mobile,offline=True)
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda msg: errors.append(msg.text) if msg.type=='error' else None)
    p.on('request',lambda req: errors.append(req.url) if req.url.startswith(('https:','http:')) else None)
    p.set_default_timeout(6000)
    if init:
        p.add_init_script(init)
    p.goto(URL)
    ready(p)
    return p

def ready(p):
    expect(p.locator('#result')).to_have_attribute('aria-busy','false')
    expect(p.locator('#result')).not_to_be_empty()
    assert not errors,errors

def shot(p,name):
    overlay=p.locator('dialog[open],body.picking').count()>0
    p.screenshot(path=CAP/(name+'.png'),animations='disabled',full_page=not overlay)

def fit(p):
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert p.evaluate('Array.from(document.images).every(x=>x.complete && x.naturalWidth>0)')
    assert not errors,errors

def activate(p,what):
    p.locator(what).first.click()
    ready(p)

def check_board(p):
    expect(p.locator('.piece')).to_have_count(9)
    assert p.locator('.active-trait').count()>=9
    assert p.locator('.piece[data-name="史密奇"]').count()==0
    expect(p.locator('#result')).to_contain_text('可解锁')

def desktop(b):
    p=open_app(b)
    check_board(p)
    shot(p,'desktop')
    fit(p)
    p.locator('[data-mode="lock"]:visible').first.click()
    p.locator('#search').fill('女坦')
    expect(p.locator('#grid [data-card="蕾欧娜"]')).to_be_visible()
    activate(p,'#grid [data-card="蕾欧娜"]')
    p.locator('#search').fill('ze li')
    activate(p,'#grid [data-card="泽丽"]')
    check_board(p)
    for n in ['蕾欧娜','泽丽']:
        expect(p.locator('.piece[data-name="'+n+'"]')).to_have_count(1)
    p.locator('[data-action="choose-pool"]:visible').first.click()
    p.locator('#pool-search').fill('伊泽瑞尔')
    p.locator('[data-pick-pool="31"]').click()
    ready(p)
    expect(p.locator('#pool-slots [data-remove-pool]')).to_have_count(5)
    check_board(p)
    shot(p,'configured')
    p.locator('[data-action="compare"]').click()
    expect(p.locator('.comparison')).to_have_count(3)
    shot(p,'compare')
    p.locator('[data-choose-plan="1"]').click()
    expect(p.locator('dialog')).not_to_be_visible()
    expect(p.locator('[data-plan="1"]')).to_have_attribute('aria-pressed','true')
    check_board(p)
    activate(p,'[data-plan="0"]')
    p.locator('.active-trait').first.click()
    expect(p.locator('dialog[open]')).to_be_visible()
    p.keyboard.press('Escape')
    activate(p,'[data-level="6"]')
    expect(p.locator('.piece')).to_have_count(6)
    shot(p,'early')
    for i in [7,8,9]:
        activate(p,'[data-level="'+str(i)+'"]')
        expect(p.locator('.piece')).to_have_count(i)
    activate(p,'[data-level="10"]')
    expect(p.locator('.piece[data-name="史密奇"]')).to_have_count(1)
    expect(p.locator('.piece[data-name="蕾欧娜"]')).to_have_count(1)
    expect(p.locator('#gear')).to_contain_text('史密奇')
    shot(p,'after')
    p.reload()
    ready(p)
    expect(p.locator('.piece[data-name="泽丽"]')).to_have_count(1)
    expect(p.locator('#pool-slots [data-remove-pool]')).to_have_count(5)
    fit(p)
    p.locator('[data-action="reset"]').first.click()
    ready(p)
    expect(p.locator('#pool-slots [data-remove-pool]')).to_have_count(0)
    p.locator('[data-action="undo"]').first.click()
    ready(p)
    expect(p.locator('#pool-slots [data-remove-pool]')).to_have_count(5)
    p.close()

def mobile(b):
    p=open_app(b,390,844,True)
    check_board(p)
    fit(p)
    shot(p,'mobile')
    p.locator('[data-action="compare"]').tap()
    shot(p,'compare-mobile')
    p.locator('[data-choose-plan="1"]').tap()
    check_board(p)
    fit(p)
    p.evaluate('window.scrollTo(0,0)')
    p.locator('[data-action="choose-pool"]:visible').first.tap()
    shot(p,'groups-mobile')
    p.locator('[data-pick-pool="0"]').tap()
    ready(p)
    p.locator('[data-open-mode="lock"]:visible').first.tap()
    p.locator('#search').fill('金克丝')
    p.locator('[data-card="金克丝"]').first.tap()
    ready(p)
    shot(p,'picker-mobile')
    p.locator('button[data-action="close-picker"]:visible').tap()
    expect(p.locator('.piece[data-name="金克丝"]')).to_have_count(1)
    fit(p)
    p.locator('.piece[data-name="金克丝"]').tap()
    shot(p,'detail-mobile')
    p.locator('[data-set-star="2"]').tap()
    ready(p)
    p.keyboard.press('Escape')
    expect(p.locator('.piece[data-name="金克丝"]')).to_have_attribute('data-star','2')
    fit(p)
    p.close()

def adapt(b):
    p=open_app(b)
    check_board(p)
    def roster():
        return set(p.locator('.piece').evaluate_all('els=>els.map(e=>e.dataset.name)'))
    team=roster()
    p.locator('.piece[data-name="蔚"]').click()
    p.locator('[data-action="substitutes"]').click()
    shot(p,'substitution')
    sub=p.locator('[data-substitute]').first
    change=sub.get_attribute('data-substitute')
    sub.click()
    ready(p)
    assert roster()==team-{'蔚'}|{change}
    check_board(p)
    p.reload()
    ready(p)
    assert roster()==team-{'蔚'}|{change}
    p.locator('[data-action="route"]').click()
    shot(p,'transition')
    expect(p.locator('.route-block')).to_have_count(4)
    p.locator('[data-link-level="7"]').click()
    expect(p.locator('.piece')).to_have_count(7)
    p.locator('[data-level="9"]').click()
    p.locator('[data-action="equipment"]').click()
    shot(p,'equipment')
    expect(p.locator('.recipe')).to_have_count(9)
    p.locator('.reserve-gear').click()
    expect(p.locator('.detail-title')).to_contain_text('史密奇')
    expect(p.locator('.recipe-list')).to_contain_text('汲取剑')
    p.keyboard.press('Escape')
    activate(p,'[data-action="reset"]')
    activate(p,'[data-action="undo"]')
    assert roster()==team-{'蔚'}|{change}, 'undo lost the chosen swap'
    p.locator('.piece[data-name="巴德"]').click()
    p.locator('#emblem').select_option('护卫')
    ready(p)
    p.keyboard.press('Escape')
    expect(p.locator('.mini-hero.lock')).to_have_count(1)
    p.locator('[data-action="traits"]').first.click()
    expect(p.locator('dialog')).to_contain_text('巴德 · 纹章')
    p.keyboard.press('Escape')
    fit(p)
    p.close()

def conflicts(b):
    p=open_app(b)
    def pin(names):
        p.locator('[data-mode="lock"]:visible').first.click()
        # Dispatch a burst of real clicks in a single task to exercise debounce.
        p.evaluate("""names=>{for(const name of names){
          document.querySelector('#grid [data-card="'+name+'"]').click()
        }}""",names)
        ready(p)
    def team():
        return set(p.locator('.piece').evaluate_all('els=>els.map(e=>e.dataset.name)'))
    nine='俄洛伊 加里奥 卢锡安 悠米 奎桑提 贾克斯 巴德 赛娜 阿狸'.split()
    pin(nine)
    expect(p.locator('.outcome')).to_contain_text('还差 1 个羁绊')
    expect(p.locator('[data-action="copy"]')).to_be_disabled()
    expect(p.locator('.mini-hero.lock')).to_have_count(9)
    shot(p,'pinned')
    assert team()==set(nine)
    activate(p,'[data-action="repair"]')
    check_board(p)
    expect(p.locator('.mini-hero.lock')).to_have_count(8)
    activate(p,'[data-action="undo"]')
    assert team()==set(nine)
    pin(['阿狸','梅尔'])
    check_board(p)
    expect(p.locator('[data-level="10"]')).to_be_disabled()
    pin(['蔚'])
    expect(p.locator('#notice')).to_contain_text('超过九人口')
    expect(p.locator('.mini-hero.lock')).to_have_count(9)
    activate(p,'[data-action="reset"]')
    pin('崔斯特 洛克 奈德丽 霞 古拉加斯 纳尔 泽丽 玛尔扎哈 阿木木'.split())
    msg=p.locator('.problem').inner_text()
    keep=team()-set(msg.split('「')[1].split('」')[0].split('、'))
    add=set(msg.split('换入')[-1].split('。')[0].split('、'))
    activate(p,'[data-action="repair"]')
    check_board(p)
    assert team()==keep|add, (team(),keep,add)
    p.reload()
    ready(p)
    assert team()==keep|add
    fit(p)
    p.close()

def robust(b):
    p=open_app(b)
    activate(p,'[data-toggle="keep"]')
    expect(p.locator('.problem')).to_contain_text('可用合奏不足')
    expect(p.locator('.problem [data-action="choose-pool"]')).to_be_visible()
    p.locator('.problem [data-action="choose-pool"]').click()
    p.locator('#pool-search').fill('莉莉娅 伊泽瑞尔')
    activate(p,'[data-pick-pool="18"]')
    check_board(p)
    expect(p.locator('.piece[data-name="金克丝"]')).to_have_count(0)
    p.locator('#grid [data-card="金克丝"]').click(button="right")
    expect(p.locator('dialog .mission')).to_contain_text('解锁条件')
    activate(p,'[data-unit-mode="allow"]')
    expect(p.locator('[data-unit-mode="allow"]')).to_have_attribute('aria-pressed','true')
    activate(p,'[data-unit-mode="lock"]')
    p.keyboard.press('Escape')
    expect(p.locator('.piece[data-name="金克丝"]')).to_have_count(1)
    activate(p,'[data-toggle="noFive"]')
    check_board(p)
    expect(p.locator('.active-trait.ensemble')).to_be_visible()
    p.evaluate('Object.defineProperty(navigator,"clipboard",{value:undefined})')
    p.locator('[data-action="copy"]').click()
    copy=p.locator('.copy-text').input_value()
    assert all(t in copy for t in ['九级解锁','本局合奏','金克丝','6级','7级','8级','9级','主 C','预留 7 金币']),copy
    p.keyboard.press('Escape')
    p.locator('header [data-action="help"]').click()
    p.locator('dialog [data-action="sources"]').click()
    assert p.locator('dialog a').count()>=8
    p.keyboard.press('Escape')
    p.locator('header [data-action="reset"]').click()
    ready(p)
    p.locator('.piece[data-name="蔚"]').click()
    activate(p,'[data-set-star="2"]')
    expect(p.locator('[data-action="substitutes"]')).to_be_visible()
    p.keyboard.press('Escape')
    fit(p)
    p.close()

def recovery(b):
    # A file: tab in privacy mode can block both persistence and web workers.
    p=open_app(b,1220,790,init="""(()=>{
      Object.defineProperty(window,'Worker',{value:undefined});
      Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled')}});
    })()""")
    check_board(p)
    assert p.evaluate("!window.Worker")
    p.keyboard.press('/')
    expect(p.locator('#search')).to_be_focused()
    p.locator('#search').fill('伊泽瑞尔')
    activate(p,'[data-card="伊泽瑞尔"]')
    expect(p.locator('#pool-slots [data-remove-pool]')).to_have_count(1)
    check_board(p)
    p.reload()
    ready(p)
    expect(p.locator('#pool-slots [data-remove-pool]')).to_have_count(0)
    check_board(p)
    p.set_viewport_size(dict(width=360,height=760))
    p.locator('[data-open-mode="ban"]').click()
    expect(p.locator('#result')).to_have_attribute('inert','')
    p.set_viewport_size(dict(width=1280,height=800))
    expect(p.locator('#result')).not_to_have_attribute('inert','')
    fit(p)
    p.close()

def changes(b):
    p=open_app(b,init="""(()=>{
      window.sends=0;
      window.Worker=class extends Worker{
        postMessage(msg){
          window.sends++;
          setTimeout(()=>super.postMessage(msg),msg.id===2?450:0);
        }
      }
    })()""")
    p.locator('#grid [data-card="塔里克"]').click()
    p.wait_for_function('sends===2')
    pending=p.evaluate("""()=>{
      const seen=s=>{const e=document.querySelector(s);
        return !!(e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden')};
      const busy=document.querySelector('#result').getAttribute('aria-busy');
      return [busy,seen('.outcome.pass'),seen('#gear'),seen('#result .calculating')];
    }""")
    p.evaluate("""()=>{for(const n of ['卡蜜尔','伊泽瑞尔','赛娜','提伯斯']){
      document.querySelector('#grid [data-card="'+n+'"]').click();
    }}""")
    ready(p)
    expect(p.locator('.pick-pool')).to_contain_text('补齐组合')
    p.locator('.pick-pool').click()
    size=p.locator('[data-pick-pool]').count()
    assert pending==['true',False,False,True] and size==1,(pending,size)
    activate(p,'[data-pick-pool="0"]')
    expect(p.locator('#pool-slots [data-remove-pool]')).to_have_count(6)
    check_board(p)
    activate(p,'[data-toggle="keep"]')
    expect(p.locator('.active-trait.ensemble')).to_be_visible()
    fit(p)
    p.close()

def layouts(b):
    for w,h in [(1920,1080),(1366,768),(1280,800),(1080,820),(960,768),(810,1024),(720,900),(430,930),(390,844),(375,812),(320,660)]:
        p=open_app(b,w,h,w<900)
        check_board(p)
        fit(p)
        shot(p,'width-'+str(w))
        p.close()

def base(b):
    p=open_app(b)
    shot(p,'desktop')
    check_board(p)
    fit(p)
    p.close()
    for w,h in [(1366,768),(390,844)]:
        p=open_app(b,w,h,w<900)
        shot(p,'width-'+str(w))
        fit(p)
        p.close()

if __name__=='__main__':
    assert (ROOT/'index.html').exists(), 'Package not built'
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(channel='msedge',headless=True)
        for scenario in (sys.argv[1:] or ['desktop','mobile','adapt','conflicts','robust','recovery','changes','layouts']):
            globals()[scenario](browser)
            print(scenario,'OK',flush=True)
        browser.close()
    assert not errors,errors
