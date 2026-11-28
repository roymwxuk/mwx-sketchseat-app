// UI text in English and Japanese. Static text in index.html is marked with data-i18n (textContent) and
// data-i18n-alt / -aria-label / -title / -placeholder (attributes); dynamic text in main.ts reads `m`.
// Server messages (API problem details, AI errors) arrive in English and are shown as they are.

export type Lang = 'en' | 'ja';

const plural = (count: number, word: string) => count + ' ' + word + (count === 1 ? '' : 's');

const en = {
    // Header and navigation
    'nav.aria': 'Views',
    'nav.booking': 'Book a table',
    'nav.staff': 'Staff reservations',
    'nav.editor': 'Floor plan editor',
    'demo.reset': 'DEMO: Reset Data',
    'lang.aria': 'Language',

    // Booking
    'view.aria': 'Map view',
    'view.plan': 'Standard plan',
    'view.drawing': 'Original drawing',
    'map.publishedImage': 'Published restaurant floor plan',
    'map.publishedPlan': 'Standardised restaurant floor plan',
    'field.date': 'Date',
    'field.time': 'Time',
    'field.party': 'Party size',
    'field.customerToken': 'Customer token',
    'field.staffToken': 'Staff token',
    'booking.refresh': 'Refresh availability',
    'legend.table': 'Table (capacity)',
    'legend.bar': 'Bar seat',
    'booking.reservations': 'Reservations in this browser',

    // Editor
    'field.adminToken': 'Administrator token',
    'group.drawing': 'Drawing',
    'group.ai': 'AI',
    'group.edit': 'Edit',
    'group.view': 'View',
    'editor.imageFile': 'Floor plan image',
    'editor.apply': 'Upload',
    'editor.aiMapping': 'AI mapping',
    'editor.undo': 'Undo',
    'editor.markersShortcut': 'Shortcut: H',
    'editor.sizeAria': 'Editor map size',
    'editor.fit': 'Fit to screen',
    'editor.compact': 'Compact',
    'editor.planPreview': 'Standard plan preview',
    'tips.summary': 'Drawing tips for AI mapping',
    'tips.body': 'Draw tables as rectangles, or as circles with an X inside, and bars as long rectangles. Draw seats as small circles around a table or along a bar counter. Chairs without a table, such as a waiting area along a wall, are ignored. Other drawings work too; shapes the AI is unsure about are marked “?” for you to decide.',
    'editor.draftImage': 'Draft restaurant floor plan',
    'editor.planAria': 'Standardised preview of the draft',
    'editor.sidePanel': 'Items and editing',
    'suggestions.ai': 'AI suggestions',
    'suggestions.sample': 'Sample suggestions',
    'suggestions.add': 'Add selected',
    'suggestions.dismiss': 'Dismiss',
    'add.title': 'Add item',
    'add.pickerAria': 'Item to add',
    'add.center': 'Place at center',
    'add.hint': 'Pick an item, then click the map to place it. Drag markers to move them.',
    'items.title': 'Items',
    'items.removeOutline': 'Remove room outline',
    'items.removeDoors': 'Remove doors',
    'item.selected': 'Selected item',
    'item.label': 'Label',
    'item.type': 'Type',
    'kind.table': 'Table',
    'kind.bar': 'Bar seat',
    'item.capacity': 'Capacity',
    'item.shape': 'Shape',
    'shape.rect': 'Rectangle',
    'shape.round': 'Round',
    'item.barNumber': 'Bar number',
    'item.remove': 'Remove this item',
    'door.selected': 'Selected door',
    'door.singleLH': 'Single, LH',
    'door.singleRH': 'Single, RH',
    'door.double': 'Double',
    'door.sliding': 'Sliding',
    'door.handHint': 'LH / RH: stand outside the room, facing the door as it swings away from you. Hinges on your left = LH, on your right = RH. The dot on the drawing marks the hinge.',
    'door.width': 'Width (% of image)',
    'door.labelPlaceholder': 'e.g. Entrance',
    'door.remove': 'Remove this door',
    'editor.save': 'Save draft',
    'editor.publish': 'Publish saved draft',
    'json.summary': 'Map as AI example JSON',
    'json.body': 'This is the current map, including unsaved edits, in the exact format the AI returns. A drawing together with this JSON, once the map is correct, is one few-shot example for teaching the AI. Chair positions are generated evenly around each table from its capacity.',
    'json.aria': 'Current map as AI example JSON',
    'json.copy': 'Copy JSON',

    // Dynamic text
    placeBar: (label: string) => label + ' (bar seat)',
    placeTable: (label: string, capacity: number) => label + ' (table for ' + capacity + ')',
    doorSingle: (hand: string, assumed: boolean) => 'single door, ' + hand + (assumed ? ' assumed' : ''),
    doorDoubleType: 'double door',
    doorSlidingType: 'sliding door',
    doorName: 'Door',
    doorDoubleName: 'Double door',
    doorSlidingName: 'Sliding door',
    doorWord: 'door',
    requestFailed: (status: number) => 'Request failed (' + status + ')',
    bookStaff: 'Mark selection reserved',
    bookCustomer: 'Book selection',
    reloadFloorPlan: 'Reload floor plan',
    openEditor: 'Open editor',
    showMarkers: 'Show markers',
    hideMarkers: 'Hide markers',

    undone: (name: string) => 'Undone: ' + name + '. Save the draft to keep this change.',
    undoMove: (name: string) => 'move ' + name,
    undoRemove: (name: string) => 'remove ' + name,
    undoAdd: (name: string) => 'add ' + name,
    undoAddDoor: (hand: string) => 'add ' + hand + ' door',
    undoAddSuggestions: 'add AI suggestions',
    undoRemoveOutline: 'remove room outline',
    undoRemoveDoors: 'remove all doors',
    undoTitle: (name: string) => 'Undo ' + name + ' (Ctrl+Z / ⌘Z)',
    nothingToUndo: 'Nothing to undo',
    removed: (name: string) => name + ' removed. Save the draft to keep this change.',
    removeNamed: (name: string) => 'Remove ' + name,

    pickerNew: 'New item',
    pickerTable: 'Table',
    pickerTableFor: (count: number) => 'Table for ' + count,
    pickerBar: 'Seat (bar seat)',
    pickerDoorLH: 'Door, LH (hinges on the left, seen from outside)',
    pickerDoorRH: 'Door, RH (hinges on the right, seen from outside)',
    pickerExisting: 'Existing tables (keep their ID)',

    copied: 'Copied.',
    copyBlocked: 'Select all and copy manually (clipboard access was blocked).',
    doorsNeedOutline: 'Doors sit in the room outline. Add an outline with AI mapping first, then place doors on its walls.',
    maxDoors: 'A floor plan can have at most 20 doors.',
    doorAdded: 'Door added on the nearest wall. Drag it along the walls, or set its type and label.',

    suggestOutline: (corners: number, replaces: boolean) =>
        'Room outline (' + corners + ' corners)' + (replaces ? ', replaces the current outline' : ''),
    suggestDoorName: (label: string | null, type: string) => (label ? label + ' ' : '') + '(' + type + ')',
    suggestDoors: (count: number, names: string, replaces: boolean) =>
        'Doors (' + count + ': ' + names + ')' + (replaces ? ', replaces the current doors' : ''),
    checkPrefix: 'Check: ',
    unclearShape: 'unclear shape',
    suggestUncertain: (label: string, note: string) => label + ' (' + note + ')',
    suggestCounted: (label: string, seats: number) => label + ' (table, ' + plural(seats, 'seat') + ' counted)',
    suggestNoSeats: (label: string, capacity: number) => label + ' (table, no seats drawn: capacity set to ' + capacity + ')',

    aiSending: 'Sending your saved floor plan to the AI model…',
    aiReading: 'The AI is reading the drawing: finding tables and bar counters, and the seats around each…',
    aiStill: 'Still working. Detailed drawings can take a minute or more…',
    aiSlow: 'Taking longer than usual. It will stop automatically after about two minutes.',
    aiTimer: (seconds: number) => 'AI mapping · ' + seconds + ' s',
    aiProgressLine: (text: string) => ' — ' + text + ' You can keep editing while it runs.',
    aiTooLong: 'AI mapping is taking too long. Try again or add tables manually.',
    aiFailed: (seconds: number, reason: string | null) =>
        'AI mapping failed after ' + seconds + ' s: ' + (reason ?? 'Could not map tables.') + ' Try again or add tables manually.',
    aiFinished: (seconds: number) => 'AI mapping finished in ' + seconds + ' s. ',
    aiSampleOnly: 'Previewing fixed sample positions.',
    aiSuggested: (summary: string, unclear: number) => summary + ' suggested. Check the capacities'
        + (unclear ? ', and decide on ' + plural(unclear, 'unclear shape') + ' marked "?" (unticked)' : '')
        + ', then choose Add selected.',
    aiNoneFound: 'No additional tables or bar seats were found.',
    aiOutlineNote: (corners: number | null, doors: number | null) =>
        (corners ? ' A room outline with ' + corners + ' corners was traced' : ' No room outline was traced')
        + (doors ? ', with ' + plural(doors, 'door') + '.' : '.'),
    aiLoadFailed: 'Could not load AI suggestions.',
    summary: (tables: number, bars: number) =>
        [tables ? plural(tables, 'table') : '', bars ? plural(bars, 'bar seat') : ''].filter(Boolean).join(' and '),
    suggestionsAdded: 'Suggestions added. Adjust positions and capacities as needed, then save the draft.',
    suggestionsDismissed: 'Suggestions dismissed.',
    outlineRemoved: 'Room outline removed. Save the draft to keep this change.',
    doorsRemoved: 'Doors removed. Save the draft to keep this change.',
    imageInvalid: 'Select a PNG or JPEG image of at most 5 MiB.',
    imageSelected: 'Image selected. Press Upload to save it, then AI mapping to find tables.',
    confirmDiscard: 'Discard unsaved floor plan changes?',
    floorPlanLoaded: 'Floor plan loaded.',
    chooseImage: 'Choose a floor plan image, then press Upload.',
    draftSaved: 'Draft saved.',
    imageApplied: 'Image uploaded. Press AI mapping to find tables and bar seats, or place them by hand.',
    published: 'Floor plan published.',

    enterParty: (max: number) => 'Enter a party size from 1 to ' + max + '.',
    selectPrompt: (party: number) => 'Select a table for ' + party + ', or ' + plural(party, 'bar seat') + '.',
    tableSelected: (place: string, party: number) => place + ' selected for ' + party + '.',
    barSelected: (names: string, party: number) => 'Bar seats ' + names + ' selected for ' + party + '.',
    barPartial: (count: number, party: number, names: string) =>
        count + ' of ' + party + ' bar seats selected (' + names + '). Choose ' + (party - count) + ' more.',
    cancelledSuffix: ' · Cancelled',
    cancel: 'Cancel',
    reservationCancelled: 'Reservation cancelled.',
    partyFull: (party: number) => 'Your party of ' + party + ' already has ' + party + ' bar seats. Deselect one first.',
    tooSmallAria: ', too small for this party',
    unavailableAria: ', unavailable',
    tooSmallTitle: (capacity: number, party: number) => 'Seats ' + capacity + ', too small for ' + party,
    alreadyBooked: 'Already booked',
    chooseDateTime: 'Choose a date and time to see available tables.',
    loadingAvailability: 'Loading availability…',
    noPublishedPlan: 'The restaurant has not published a floor plan yet.',
    noFit: (party: number | string) => 'No table or bar seats fit a party of ' + party + ' at this time.',
    enterStaffToken: 'Enter your staff token to reserve.',
    enterCustomerToken: 'Enter your customer token to book.',
    partyOf: (places: string, party: number) => places + ' · party of ' + party,
    confirmed: (label: string) => 'Reservation confirmed: ' + label + '.',
    confirmReset: 'Reset all demo data? This deletes every floor plan, reservation and AI suggestion, and restores tables T1–T3.',
    resetNeedsToken: 'Enter the administrator token in the Floor plan editor, then try again.',
    resetFailed: (reason: string) => 'Reset failed: ' + reason,
};

export type Messages = typeof en;

const ja: Messages = {
    'nav.aria': '表示',
    'nav.booking': 'テーブルを予約',
    'nav.staff': 'スタッフ用予約管理',
    'nav.editor': 'フロアプラン編集',
    'demo.reset': 'デモ: データをリセット',
    'lang.aria': '言語',

    'view.aria': 'マップ表示',
    'view.plan': '標準プラン',
    'view.drawing': '元の図面',
    'map.publishedImage': '公開中のレストランのフロアプラン',
    'map.publishedPlan': '標準化したレストランのフロアプラン',
    'field.date': '日付',
    'field.time': '時間',
    'field.party': '人数',
    'field.customerToken': 'お客様トークン',
    'field.staffToken': 'スタッフトークン',
    'booking.refresh': '空席状況を更新',
    'legend.table': 'テーブル（定員）',
    'legend.bar': 'カウンター席',
    'booking.reservations': 'このブラウザでの予約',

    'field.adminToken': '管理者トークン',
    'group.drawing': '図面',
    'group.ai': 'AI',
    'group.edit': '編集',
    'group.view': '表示',
    'editor.imageFile': 'フロアプラン画像',
    'editor.apply': 'アップロード',
    'editor.aiMapping': 'AIマッピング',
    'editor.undo': '元に戻す',
    'editor.markersShortcut': 'ショートカット: H',
    'editor.sizeAria': 'エディターのマップサイズ',
    'editor.fit': '画面に合わせる',
    'editor.compact': 'コンパクト',
    'editor.planPreview': '標準プランをプレビュー',
    'tips.summary': 'AIマッピング用の描き方のコツ',
    'tips.body': 'テーブルは長方形、または中に×を描いた円で、カウンターは細長い長方形で描いてください。席はテーブルの周りやカウンター沿いに小さな円で描きます。壁際の待合スペースなど、テーブルのない椅子は無視されます。他の描き方でも認識できます。AIが判断に迷った形状には「?」が付くので、ご自身で判断してください。',
    'editor.draftImage': '下書きのフロアプラン',
    'editor.planAria': '下書きの標準プランプレビュー',
    'editor.sidePanel': 'アイテムと編集',
    'suggestions.ai': 'AIの提案',
    'suggestions.sample': 'サンプルの提案',
    'suggestions.add': '選択した項目を追加',
    'suggestions.dismiss': '破棄',
    'add.title': 'アイテムを追加',
    'add.pickerAria': '追加するアイテム',
    'add.center': '中央に配置',
    'add.hint': 'アイテムを選んでからマップをクリックすると配置できます。マーカーはドラッグで移動できます。',
    'items.title': 'アイテム',
    'items.removeOutline': '部屋の外形を削除',
    'items.removeDoors': 'ドアを削除',
    'item.selected': '選択中のアイテム',
    'item.label': 'ラベル',
    'item.type': '種類',
    'kind.table': 'テーブル',
    'kind.bar': 'カウンター席',
    'item.capacity': '定員',
    'item.shape': '形状',
    'shape.rect': '長方形',
    'shape.round': '円形',
    'item.barNumber': 'カウンター番号',
    'item.remove': 'このアイテムを削除',
    'door.selected': '選択中のドア',
    'door.singleLH': '片開き・LH',
    'door.singleRH': '片開き・RH',
    'door.double': '両開き',
    'door.sliding': '引き戸',
    'door.handHint': 'LH / RH: 部屋の外に立ち、向こう側（部屋の内側）へ開くドアに向かったとき、蝶番が左側ならLH、右側ならRHです。図面上の点が蝶番の位置です。',
    'door.width': '幅（画像幅に対する%）',
    'door.labelPlaceholder': '例: 入口',
    'door.remove': 'このドアを削除',
    'editor.save': '下書きを保存',
    'editor.publish': '下書きを公開',
    'json.summary': 'AI用サンプルJSONとしてのマップ',
    'json.body': '未保存の編集を含む現在のマップを、AIが返すのとまったく同じ形式で表示しています。マップが正しくなったら、図面とこのJSONの組み合わせがAIに教えるためのfew-shotサンプル1件になります。椅子の位置は各テーブルの定員から周囲に均等に生成されます。',
    'json.aria': '現在のマップ（AI用サンプルJSON）',
    'json.copy': 'JSONをコピー',

    placeBar: label => label + '（カウンター席）',
    placeTable: (label, capacity) => label + '（' + capacity + '人用テーブル）',
    doorSingle: (hand, assumed) => '片開きドア・' + hand + (assumed ? '（推定）' : ''),
    doorDoubleType: '両開きドア',
    doorSlidingType: '引き戸',
    doorName: 'ドア',
    doorDoubleName: '両開きドア',
    doorSlidingName: '引き戸',
    doorWord: 'ドア',
    requestFailed: status => 'リクエストに失敗しました（' + status + '）',
    bookStaff: '選択した席を予約済みにする',
    bookCustomer: '選択した席を予約',
    reloadFloorPlan: 'フロアプランを再読み込み',
    openEditor: 'エディターを開く',
    showMarkers: 'マーカーを表示',
    hideMarkers: 'マーカーを隠す',

    undone: name => '元に戻しました: ' + name + '。この変更を残すには下書きを保存してください。',
    undoMove: name => name + 'の移動',
    undoRemove: name => name + 'の削除',
    undoAdd: name => name + 'の追加',
    undoAddDoor: hand => hand + 'ドアの追加',
    undoAddSuggestions: 'AI提案の追加',
    undoRemoveOutline: '部屋の外形の削除',
    undoRemoveDoors: 'すべてのドアの削除',
    undoTitle: name => '元に戻す: ' + name + '（Ctrl+Z / ⌘Z）',
    nothingToUndo: '元に戻せる操作はありません',
    removed: name => name + 'を削除しました。この変更を残すには下書きを保存してください。',
    removeNamed: name => name + 'を削除',

    pickerNew: '新しいアイテム',
    pickerTable: 'テーブル',
    pickerTableFor: count => count + '人用テーブル',
    pickerBar: '席（カウンター席）',
    pickerDoorLH: 'ドア・LH（外から見て蝶番が左）',
    pickerDoorRH: 'ドア・RH（外から見て蝶番が右）',
    pickerExisting: '既存のテーブル（IDを維持）',

    copied: 'コピーしました。',
    copyBlocked: 'クリップボードへのアクセスがブロックされました。すべて選択して手動でコピーしてください。',
    doorsNeedOutline: 'ドアは部屋の外形上に配置されます。先にAIマッピングで外形を追加してから、その壁にドアを配置してください。',
    maxDoors: 'フロアプランに配置できるドアは最大20個です。',
    doorAdded: '最も近い壁にドアを追加しました。壁に沿ってドラッグするか、種類とラベルを設定してください。',

    suggestOutline: (corners, replaces) => '部屋の外形（角' + corners + '個）' + (replaces ? '、現在の外形を置き換えます' : ''),
    suggestDoorName: (label, type) => (label ? label + ' ' : '') + '（' + type + '）',
    suggestDoors: (count, names, replaces) => 'ドア（' + count + '個: ' + names + '）' + (replaces ? '、現在のドアを置き換えます' : ''),
    checkPrefix: '要確認: ',
    unclearShape: '形状が不明',
    suggestUncertain: (label, note) => label + '（' + note + '）',
    suggestCounted: (label, seats) => label + '（テーブル、席を' + seats + '席検出）',
    suggestNoSeats: (label, capacity) => label + '（テーブル、席の描画なし: 定員を' + capacity + 'に設定）',

    aiSending: '保存したフロアプランをAIモデルに送信しています…',
    aiReading: 'AIが図面を読み取っています: テーブルとカウンター、それぞれの周りの席を探しています…',
    aiStill: '処理中です。細かい図面では1分以上かかることがあります…',
    aiSlow: '通常より時間がかかっています。約2分で自動的に停止します。',
    aiTimer: seconds => 'AIマッピング · ' + seconds + '秒',
    aiProgressLine: text => ' — ' + text + ' 実行中も編集を続けられます。',
    aiTooLong: 'AIマッピングに時間がかかりすぎています。もう一度試すか、手動でテーブルを追加してください。',
    aiFailed: (seconds, reason) => 'AIマッピングが' + seconds + '秒後に失敗しました: ' + (reason ?? 'テーブルを検出できませんでした。')
        + ' もう一度試すか、手動でテーブルを追加してください。',
    aiFinished: seconds => 'AIマッピングが完了しました（' + seconds + '秒）。',
    aiSampleOnly: '固定のサンプル位置をプレビューしています。',
    aiSuggested: (summary, unclear) => summary + 'を提案しました。定員を確認'
        + (unclear ? 'し、「?」の付いた不明な形状' + unclear + '個（未選択）を採用するか判断' : '')
        + 'してから、「選択した項目を追加」を押してください。',
    aiNoneFound: '追加のテーブルやカウンター席は見つかりませんでした。',
    aiOutlineNote: (corners, doors) =>
        (corners ? '部屋の外形（角' + corners + '個）を検出しました。' : '部屋の外形は検出されませんでした。')
        + (doors ? 'ドアを' + doors + '個検出しました。' : ''),
    aiLoadFailed: 'AIの提案を読み込めませんでした。',
    summary: (tables, bars) =>
        [tables ? 'テーブル' + tables + '台' : '', bars ? 'カウンター席' + bars + '席' : ''].filter(Boolean).join('と'),
    suggestionsAdded: '提案を追加しました。必要に応じて位置と定員を調整し、下書きを保存してください。',
    suggestionsDismissed: '提案を破棄しました。',
    outlineRemoved: '部屋の外形を削除しました。この変更を残すには下書きを保存してください。',
    doorsRemoved: 'ドアを削除しました。この変更を残すには下書きを保存してください。',
    imageInvalid: '5 MiB以下のPNGまたはJPEG画像を選択してください。',
    imageSelected: '画像を選択しました。「アップロード」で保存してから、「AIマッピング」でテーブルを検出してください。',
    confirmDiscard: '保存していないフロアプランの変更を破棄しますか？',
    floorPlanLoaded: 'フロアプランを読み込みました。',
    chooseImage: 'フロアプラン画像を選択して「アップロード」を押してください。',
    draftSaved: '下書きを保存しました。',
    imageApplied: '画像をアップロードしました。「AIマッピング」でテーブルとカウンター席を検出するか、手動で配置してください。',
    published: 'フロアプランを公開しました。',

    enterParty: max => '人数を1〜' + max + 'で入力してください。',
    selectPrompt: party => party + '名様が座れるテーブル、またはカウンター席を' + party + '席選択してください。',
    tableSelected: (place, party) => place + 'を' + party + '名で選択しました。',
    barSelected: (names, party) => 'カウンター席 ' + names + ' を' + party + '名で選択しました。',
    barPartial: (count, party, names) =>
        'カウンター席を' + party + '席中' + count + '席選択済み（' + names + '）。あと' + (party - count) + '席選んでください。',
    cancelledSuffix: ' · キャンセル済み',
    cancel: 'キャンセル',
    reservationCancelled: '予約をキャンセルしました。',
    partyFull: party => party + '名様分のカウンター席はすでに選択済みです。先にどれかの選択を解除してください。',
    tooSmallAria: '、この人数には小さすぎます',
    unavailableAria: '、予約できません',
    tooSmallTitle: (capacity, party) => '定員' + capacity + '名のため' + party + '名では利用できません',
    alreadyBooked: '予約済み',
    chooseDateTime: '日付と時間を選ぶと空席が表示されます。',
    loadingAvailability: '空席状況を読み込んでいます…',
    noPublishedPlan: 'このレストランはまだフロアプランを公開していません。',
    noFit: party => 'この時間帯に' + party + '名様が座れるテーブルやカウンター席はありません。',
    enterStaffToken: '予約するにはスタッフトークンを入力してください。',
    enterCustomerToken: '予約するにはお客様トークンを入力してください。',
    partyOf: (places, party) => places + ' · ' + party + '名',
    confirmed: label => '予約が確定しました: ' + label + '。',
    confirmReset: 'デモデータをすべてリセットしますか？すべてのフロアプラン、予約、AIの提案が削除され、テーブルT1〜T3が復元されます。',
    resetNeedsToken: 'フロアプラン編集で管理者トークンを入力してから、もう一度お試しください。',
    resetFailed: reason => 'リセットに失敗しました: ' + reason,
};

const dictionaries: Record<Lang, Messages> = { en, ja };
const langKey = 'sketchseat-lang';

function initialLang(): Lang {
    const requested = new URLSearchParams(location.search).get('lang');
    if (requested === 'en' || requested === 'ja') return requested;
    try {
        const saved = localStorage.getItem(langKey);
        if (saved === 'en' || saved === 'ja') return saved;
    } catch { /* storage unavailable */ }
    return (navigator.languages ?? [navigator.language]).some(code => code?.toLowerCase().startsWith('ja')) ? 'ja' : 'en';
}

export let lang: Lang = initialLang();
/** The current language's messages; a live binding that follows setLang. */
export let m: Messages = dictionaries[lang];

export function setLang(next: Lang) {
    lang = next;
    m = dictionaries[next];
    try { localStorage.setItem(langKey, next); } catch { /* The choice still applies to this page. */ }
    applyStaticText();
}

type StaticKey = { [K in keyof Messages]: Messages[K] extends string ? K : never }[keyof Messages];

/** Translates the static text and attributes marked in index.html. */
export function applyStaticText(root: ParentNode = document) {
    document.documentElement.lang = lang;
    const text = (key: string | undefined) => (key && typeof m[key as StaticKey] === 'string' ? m[key as StaticKey] : null);
    for (const element of root.querySelectorAll<HTMLElement>('[data-i18n]')) {
        const value = text(element.dataset.i18n);
        if (value !== null) element.textContent = value;
    }
    for (const attribute of ['alt', 'aria-label', 'title', 'placeholder']) {
        const data = 'i18n' + attribute.replace(/(^|-)(\w)/g, (_, __, letter: string) => letter.toUpperCase());
        for (const element of root.querySelectorAll<HTMLElement>('[data-i18n-' + attribute + ']')) {
            const value = text(element.dataset[data]);
            if (value !== null) element.setAttribute(attribute, value);
        }
    }
    for (const control of root.querySelectorAll<HTMLButtonElement>('button[data-lang]')) {
        control.setAttribute('aria-pressed', String(control.dataset.lang === lang));
    }
}
