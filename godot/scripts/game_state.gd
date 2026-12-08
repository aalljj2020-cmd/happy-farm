# قوانين اللعبة (منقولة من src/engine في نسخة المتصفح)
extends RefCounted

const SAVE_PATH = "user://save.json"

var data = {}
var state = {}

func _init():
	data = JSON.parse_string(FileAccess.get_file_as_string("res://data/game_data.json"))
	load_game()

func config(key):
	return data["GAME_CONFIG"][key]

func now():
	return Time.get_unix_time_from_system()

func new_state():
	return {
		"coins": config("INITIAL_COINS"), "gems": config("INITIAL_GEMS"),
		"level": 1, "xp": 0, "plots": [], "paid_slots": config("FREE_FIELDS"),
		"barn": {"wheat": 2}, "fertilizers": {"normal": 2, "super": 1},
		"seed": "wheat", "fert": "normal", "last_tick": now()
	}

func load_game():
	state = new_state()
	if FileAccess.file_exists(SAVE_PATH):
		var loaded = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH))
		if typeof(loaded) == TYPE_DICTIONARY:
			state.merge(loaded, true)
	tick()

func save_game():
	var file = FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file:
		file.store_string(JSON.stringify(state))

# ---------- المستويات ----------
func xp_for_level(level):
	level = int(level)
	if level <= 1:
		return 0
	var table = data["LEVEL_XP_TABLE"]
	if level < table.size():
		return int(table[level])
	var extra = level - (table.size() - 1)
	return 2400 + extra * 750 + extra * extra * 120

func add_xp(amount):
	state["xp"] += amount
	var leveled = false
	while state["xp"] >= xp_for_level(state["level"] + 1):
		state["level"] += 1
		state["coins"] += state["level"] * 20
		state["gems"] += 1
		leveled = true
	return leveled

# ---------- الوقت والنمو ----------
func speed_of(plot):
	var mult = float(config("WATER_SPEED_MULTIPLIER")) if plot["watered"] else 1.0
	if plot["issue"] != "":
		mult *= float(config("WEED_SLOW_MULTIPLIER"))
	return mult

func crop_of(plot):
	return data["CROPS"][plot["crop"]]

func tick():
	var elapsed = maxf(0.0, now() - float(state["last_tick"]))
	state["last_tick"] = now()
	for plot in state["plots"]:
		if plot["status"] != "growing":
			continue
		var grow = float(crop_of(plot)["growSeconds"])
		plot["progress"] = minf(grow, float(plot["progress"]) + elapsed * speed_of(plot))
		if not plot["checked"] and plot["progress"] >= grow * 0.35 and plot["progress"] < grow:
			plot["checked"] = true
			if randf() < 0.25:
				plot["issue"] = "weed" if randf() < 0.55 else "bug"
		if plot["progress"] >= grow:
			plot["status"] = "ready"
			plot["issue"] = ""

func remaining_seconds(plot):
	var left = maxf(0.0, float(crop_of(plot)["growSeconds"]) - float(plot["progress"]))
	return int(ceil(left / speed_of(plot)))

# ---------- الحقول ----------
func field_at(cell):
	for plot in state["plots"]:
		if int(plot["gx"]) == cell.x and int(plot["gy"]) == cell.y:
			return plot
	return null

func on_land(cell):
	var size = int(config("LAND_SIZE"))
	return cell.x >= 0 and cell.y >= 0 and cell.x < size and cell.y < size

func next_field_cost():
	var count = state["plots"].size()
	if count < state["paid_slots"]:
		return 0
	var costs = data["PLOT_UNLOCK_COSTS"]
	return int(costs[count]) if count < costs.size() else 500

func place_field(cell):
	if not on_land(cell) or field_at(cell) != null:
		return ""
	if state["plots"].size() >= int(config("MAX_FIELDS")):
		return "وصلت الحد الأقصى للحقول"
	var cost = next_field_cost()
	if state["coins"] < cost:
		return "تحتاج %d عملة لحرث حقل جديد" % cost
	state["coins"] -= cost
	state["plots"].append({"gx": cell.x, "gy": cell.y, "status": "plowed", "crop": "",
		"watered": false, "issue": "", "checked": false, "progress": 0.0})
	state["paid_slots"] = maxi(int(state["paid_slots"]), state["plots"].size())
	return ""

func move_field(plot, cell):
	if not on_land(cell) or field_at(cell) != null:
		return false
	plot["gx"] = cell.x
	plot["gy"] = cell.y
	return true

# يرجع {ok, text} : النص رسالة نجاح أو سبب الرفض
func use_tool(plot, tool):
	match tool:
		"seed":
			if plot["status"] != "plowed":
				return fail("هذا الحقل مزروع")
			var crop = data["CROPS"][state["seed"]]
			if state["level"] < crop["unlockLevel"]:
				return fail("تحتاج المستوى %d" % int(crop["unlockLevel"]))
			var cost = int(crop["seedCost"])
			var has_assets = state["barn"].size() > 0 or state["plots"].any(func(p): return p["status"] != "plowed")
			if state["seed"] == "wheat" and state["coins"] < cost and not has_assets:
				cost = 0
			if state["coins"] < cost:
				return fail("لا توجد عملات كافية")
			state["coins"] -= cost
			plot.merge({"status": "growing", "crop": state["seed"], "watered": false,
				"issue": "", "checked": false, "progress": 0.0}, true)
			return done("-%d" % cost)
		"water":
			if plot["status"] != "growing" or plot["watered"]:
				return fail("لا يحتاج سقاية")
			plot["watered"] = true
			return done("سرعة ×2")
		"clean":
			if plot["status"] != "growing" or plot["issue"] == "":
				return fail("الحقل نظيف")
			plot["issue"] = ""
			state["coins"] += 4
			add_xp(3)
			return done("+4 عملة")
		"fertilizer":
			var kind = state["fert"]
			if plot["status"] != "growing":
				return fail("السماد للمحاصيل التي تنمو")
			if state["fertilizers"][kind] <= 0:
				return fail("خلص السماد")
			state["fertilizers"][kind] -= 1
			var grow = float(crop_of(plot)["growSeconds"])
			if kind == "super":
				plot["progress"] = grow
			else:
				plot["progress"] += (grow - plot["progress"]) * 0.5
			if plot["progress"] >= grow:
				plot["status"] = "ready"
				plot["issue"] = ""
			return done("تم التسميد")
		"harvest":
			if plot["status"] != "ready":
				return fail("المحصول لم ينضج بعد")
			var crop = crop_of(plot)
			var id = plot["crop"]
			state["barn"][id] = state["barn"].get(id, 0) + crop["harvestYield"]
			var leveled = add_xp(crop["xp"])
			plot.merge({"status": "plowed", "crop": "", "watered": false,
				"issue": "", "checked": false, "progress": 0.0}, true)
			var text = "+%d %s" % [int(crop["harvestYield"]), crop["name"]]
			return done(text + (" - مستوى جديد!" if leveled else ""))
	return fail("")

func done(text):
	return {"ok": true, "text": text}

func fail(text):
	return {"ok": false, "text": text}

func sell_all(id):
	var qty = int(state["barn"].get(id, 0))
	if qty <= 0:
		return
	state["coins"] += qty * int(data["CROPS"][id]["sellPrice"])
	state["barn"].erase(id)
