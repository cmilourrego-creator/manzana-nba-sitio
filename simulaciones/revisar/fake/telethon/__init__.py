import re
H = []
class _Ev:
    def __init__(self, pattern=None): self.pattern = pattern
class events:
    class NewMessage(_Ev): pass
    class CallbackQuery(_Ev): pass
    InlineQuery = _Ev
class Button:
    inline = staticmethod(lambda *a, **k: None)
class TelegramClient:
    def __init__(self, *a, **k): pass
    def on(self, ev):
        def dec(fn): H.append((ev, fn)); return fn
        return dec
    def start(self, **k): pass
    def run_until_disconnected(self): pass
