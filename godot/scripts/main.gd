# الواجهة: الشريط العلوي والأزرار واللوحات
extends Node

const GameState = preload("res://scripts/game_state.gd")
const Farm = preload("res://scripts/farm.gd")

var game
var farm
var root
var hud_label
var mode_box
var mode_label
var toast
var panel = null
var menu_plot = null
var toast_time = 0.0
var save_time = 0.0

func _ready():
	game = GameState.new()
	farm = Farm.new()
	farm.game = game
	add_child(farm)
	farm.center_camera()
	build_ui()
	farm.tapped_field.connect(on_tapped_field)
	farm.mode_changed.connect(refresh_mode)
	farm.message.connect(show_toast)
	farm.changed.connect(refresh_hud)
	var timer = Timer.new()
	timer.wait_time = 1.0
	timer.autostart = true
	timer.timeout.connect(on_second)
	add_child(timer)
	refresh_hud()
	refresh_mode()

func _notification(what):
	if game and (what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_WM_CLOSE_REQUEST):
		game.save_game()

func on_second():
	game.tick()
	farm.queue_redraw()
	refresh_hud()
	toast_time -= 1.0
	if toast_time <= 0:
		toast.text = ""
	save_time += 1.0
	if save_time >= 5:
		save_time = 0.0
		game.save_game()

# ---------- بناء الواجهة ----------
func build_ui():
	var layer = CanvasLayer.new()
	add_child(layer)
	var theme = Theme.new()
	var font = SystemFont.new()
	font.font_names = PackedStringArray(["Noto Naskh Arabic", "Noto Sans Arabic", "sans-serif"])
	theme.default_font = font
	theme.default_font_size = 30
	root = Control.new()
	root.theme = theme
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	layer.add_child(root)

	hud_label = make_label(Control.PRESET_TOP_WIDE, 40, 100)
	toast = make_label(Control.PRESET_TOP_WIDE, 150, 210)

	mode_box = HBoxContainer.new()
	place(mode_box, Control.PRESET_BOTTOM_WIDE, -250, -170)
	mode_box.alignment = BoxContainer.ALIGNMENT_CENTER
	mode_label = Label.new()
	mode_label.add_theme_color_override("font_outline_color", Color.BLACK)
	mode_label.add_theme_constant_override("outline_size", 8)
	mode_box.add_child(mode_label)
	mode_box.add_child(make_button("إلغاء", func(): farm.set_mode("")))

	var dock = HBoxContainer.new()
	place(dock, Control.PRESET_BOTTOM_WIDE, -140, -30)
	dock.alignment = BoxContainer.ALIGNMENT_CENTER
	dock.add_child(make_button("حرث", func(): start_mode("plow")))
	dock.add_child(make_button("تحريك", func(): start_mode("move")))
	dock.add_child(make_button("الحظيرة", open_barn))

func place(control, preset, top, bottom):
	control.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(control)
	# يضبط المراسي والحواف معاً حتى يأخذ العنصر عرض الشاشة كاملاً
	control.set_anchors_and_offsets_preset(preset)
	control.offset_top = top
	control.offset_bottom = bottom

func make_label(preset, top, bottom):
	var label = Label.new()
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.add_theme_color_override("font_outline_color", Color.BLACK)
	label.add_theme_constant_override("outline_size", 8)
	place(label, preset, top, bottom)
	return label

func make_button(text, action, icon_path = ""):
	var button = Button.new()
	button.text = text
	button.custom_minimum_size = Vector2(150, 90)
	if icon_path != "":
		button.icon = load("res://images/%s.webp" % icon_path)
		button.expand_icon = true
		button.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
		button.vertical_icon_alignment = VERTICAL_ALIGNMENT_TOP
		button.custom_minimum_size = Vector2(175, 165)
	button.pressed.connect(action)
	return button

# لوحة في أسفل الشاشة (columns أعمدة)
func open_panel(title, columns):
	close_panel()
	panel = PanelContainer.new()
	root.add_child(panel)
	panel.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	panel.grow_vertical = Control.GROW_DIRECTION_BEGIN
	var box = VBoxContainer.new()
	panel.add_child(box)
	var header = Label.new()
	header.text = title
	header.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(header)
	var grid = GridContainer.new()
	grid.columns = columns
	grid.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	box.add_child(grid)
	box.add_child(make_button("إغلاق", close_panel))
	return grid

func close_panel():
	menu_plot = null
	if panel != null:
		panel.queue_free()
		panel = null

func start_mode(value):
	close_panel()
	farm.set_mode("" if farm.mode == value else value)

func refresh_hud():
	var s = game.state
	hud_label.text = "عملات %d  |  جواهر %d  |  مستوى %d  (%d/%d)" % [
		int(s["coins"]), int(s["gems"]), int(s["level"]), int(s["xp"]), game.xp_for_level(s["level"] + 1)]

func refresh_mode():
	var names = {"move": "تحريك: اسحب الحقل", "water": "سقي: مرر على الحقول",
		"clean": "تنظيف: مرر على الحقول", "harvest": "حصاد: مرر على الحقول", "fertilizer": "تسميد: مرر على الحقول"}
	mode_box.visible = farm.mode != ""
	if farm.mode == "plow":
		mode_label.text = "حرث: المس أرضاً فاضية (%d عملة)" % game.next_field_cost()
	elif farm.mode == "seed":
		mode_label.text = "زراعة %s: مرر على الحقول" % game.data["CROPS"][game.state["seed"]]["name"]
	else:
		mode_label.text = names.get(farm.mode, "")

func show_toast(text):
	toast.text = text
	toast_time = 2.0

# ---------- لمس الحقول ----------
func on_tapped_field(plot, _pos):
	close_panel()
	if plot == null:
		return
	if plot["status"] == "plowed":
		open_seeds(plot)
	else:
		open_field_menu(plot)

func open_seeds(plot):
	# أعمدة أكثر في العرض الأفقي حتى لا تطول اللوحة عن الشاشة
	var columns = clampi(int(root.size.x / 190.0), 3, 9)
	var grid = open_panel("متجر البذور", columns)
	for id in game.data["CROPS"]:
		var crop = game.data["CROPS"][id]
		var locked = game.state["level"] < crop["unlockLevel"]
		var info = "مستوى %d" % int(crop["unlockLevel"]) if locked else "%d عملة" % int(crop["seedCost"])
		var button = make_button(crop["name"] + "\n" + info, plant.bind(id, plot), "crops/%s_100" % id)
		button.disabled = locked
		grid.add_child(button)

func plant(id, plot):
	close_panel()
	game.state["seed"] = id
	farm.set_mode("seed")
	farm.apply(plot, false)

func open_field_menu(plot):
	var crop = game.crop_of(plot)
	if plot["status"] == "ready":
		var ready_grid = open_panel(crop["name"] + " - ناضج", 1)
		ready_grid.add_child(make_button("حصاد", use_on.bind("harvest", "", plot)))
		return
	var grid = open_panel("%s - باقي %d ثانية" % [crop["name"], game.remaining_seconds(plot)], 2)
	if plot["issue"] != "":
		grid.add_child(make_button("تنظيف", use_on.bind("clean", "", plot)))
	grid.add_child(make_button("سقي", use_on.bind("water", "", plot), "icons/icon_water"))
	var fert = game.state["fertilizers"]
	grid.add_child(make_button("سماد (%d)" % int(fert["normal"]), use_on.bind("fertilizer", "normal", plot)))
	grid.add_child(make_button("خارق (%d)" % int(fert["super"]), use_on.bind("fertilizer", "super", plot)))

func use_on(tool, fert, plot):
	close_panel()
	if fert != "":
		game.state["fert"] = fert
	farm.set_mode(tool)
	farm.apply(plot, false)

func open_barn():
	farm.set_mode("")
	var grid = open_panel("الحظيرة: المس المحصول لبيع الكل", 3)
	for id in game.state["barn"]:
		var crop = game.data["CROPS"][id]
		var qty = int(game.state["barn"][id])
		var text = "%s × %d\n+%d" % [crop["name"], qty, qty * int(crop["sellPrice"])]
		grid.add_child(make_button(text, sell.bind(id), "crops/%s_100" % id))

func sell(id):
	game.sell_all(id)
	game.save_game()
	refresh_hud()
	open_barn()
