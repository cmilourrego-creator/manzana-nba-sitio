import sys, os, asyncio, re, time
sys.path[:0] = [sys.argv[1], os.path.join(os.path.dirname(__file__), 'fake')]
os.environ.update(API_ID='1', API_HASH='x', BOT_TOKEN='x')
import telethon, bot_comandos
bot_comandos.main()
h = [fn for ev, fn in telethon.H if isinstance(getattr(ev, 'pattern', None), str) and 'revisar' in ev.pattern][0]
class Msg:
    def __init__(s, t): s.t = t
    async def edit(s, t, **k): print('   (editado)\n' + t)
class Ev:
    def __init__(s, uid, priv): s.sender_id, s.is_private = uid, priv
    async def respond(s, t, **k): print('   respuesta:', t); return Msg(t)
for nombre, uid, priv in [('dueño en privado', 777, True), ('otra persona', 555, False if 0 else True), ('dueño en un grupo', 777, False)]:
    print('==', nombre); t0 = time.time(); asyncio.run(h(Ev(uid, priv))); print('   (%.1f s)' % (time.time() - t0))
