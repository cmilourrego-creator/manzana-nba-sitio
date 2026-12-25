class _Ev:
    def __init__(self, *a, **k): pass
class events:
    NewMessage = MessageDeleted = MessageEdited = CallbackQuery = InlineQuery = _Ev
class TelegramClient:
    def __init__(self, *a, **k): pass
    def on(self, *a, **k): return lambda fn: fn
