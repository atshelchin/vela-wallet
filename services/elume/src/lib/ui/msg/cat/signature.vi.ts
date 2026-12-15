/**
 * Thông điệp của lõi, phần signature: mẫu câu tiếng Việt của từng id. Gộp vào `VI` (`../vi.ts`),
 * nơi `satisfies Templates` buộc mỗi id đều có câu tiếng Việt. Chỉ người viết bản tiếng Việt sửa
 * tệp này (docs/locales.md).
 *
 * `{who}` của các id Permit2Nonce* là một từ của lõi (“Permit2”, “Hợp đồng xác minh chữ ký”), đã
 * viết hoa, nên đứng đầu câu được. `{until}` có thể là “không bao giờ (…)”, nên đứng sau dấu hai chấm.
 */
import type { MsgKey, Template } from '../types.ts';

export const VI_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: 'Đây không phải JSON hợp lệ.',
	SigWhoSignsIt:
		'Yêu cầu không nêu người ký, nên chưa xác định được người ký có phải là chủ sở hữu của số token hoặc lệnh này hay không, cũng như phần nhận về có được trả cho người ký hay không.',
	SigNoPracticalDeadline:
		'Có thể nộp chữ ký này vào bất cứ lúc nào, cho đến khi nonce của nó được dùng.',
	SigWhichTokenThisIs:
		'Elume chưa đọc tên, ký hiệu và số chữ số thập phân của token; số lượng tính bằng đơn vị gốc.',
	SigWhetherTheNonceIsCurrent:
		'Chữ ký chỉ dùng được khi nonce mà token ghi cho chủ sở hữu đúng bằng nonce đã ký; Elume chưa đọc nonce đó.',
	SigWhoTheSpenderIs:
		'Elume chưa kiểm tra bên được cấp quyền là một hợp đồng đã biết hay là tài khoản của ai đó.',
	SigNoPracticalDeadline2:
		'Có thể nộp lệnh chuyển đã ký này vào bất cứ lúc nào, cho đến khi nó được dùng hoặc bị hủy.',
	SigWhetherTheTokenHonoursThis:
		'Hợp đồng xác minh chữ ký có làm đúng đặc tả EIP-3009 hay không là do mã của chính hợp đồng đó quyết định.',
	SigDataMayBeAHash:
		'Thông điệp bên trong dài 32 byte: đó có thể là mã băm của bất cứ thứ gì (một giao dịch, một thông điệp khác) mà yêu cầu không cho thấy.',
	SigWhatTheInnerMessageIs:
		'Các byte của thông điệp hiển thị ở trên; ý nghĩa của chúng do bên yêu cầu đặt ra, và Elume không diễn giải.',
	SigNoDeadline:
		'Expiry 0: có thể nộp chữ ký này vào bất cứ lúc nào, cho đến khi nonce của nó được dùng.',
	SigWhichTokenThisIs2: 'Elume chưa đọc tên và ký hiệu của token.',
	SigWhetherTheNonceIsCurrent2: 'Elume chưa đọc nonce mà token ghi cho người nắm giữ.',
	SigWhetherPermit2MayMoveTheseTokens:
		'Permit2 chỉ chuyển được một token khi người ký đã cấp quyền cho Permit2 trên token đó (hạn mức ERC-20); Elume chưa đọc điều này.',
	SigWhetherTheNoncesAreCurrent:
		'Mỗi nonce đã ký phải bằng nonce hiện tại của Permit2 cho chủ sở hữu, token và bên được cấp quyền này; Elume chưa đọc điều này.',
	SigWhichTokensTheseAre:
		'Elume chưa đọc tên, ký hiệu và số chữ số thập phân; số lượng tính bằng đơn vị gốc.',
	SigWhetherPermit2MayMoveTheseTokens2:
		'Permit2 chỉ chuyển được một token khi người ký đã cấp quyền cho Permit2 trên token đó; Elume chưa đọc điều này.',
	SigWhetherTheNonceIsUnused:
		'Nonce của Permit2 chỉ dùng được một lần, theo thứ tự bất kỳ; Elume chưa kiểm tra nonce này đã được dùng hay chưa.',
	SigNothingGuaranteedInReturn:
		'Mọi đầu ra trả cho người ký đều có mức tối thiểu là 0: bên khớp lệnh có thể không trả cho người ký thứ gì.',
	SigWhetherPermit2MayMoveTheseTokens3:
		'Permit2 chỉ chuyển được một token khi người tạo lệnh hoán đổi đã cấp quyền cho Permit2 trên token đó; Elume chưa đọc điều này.',
	SigWhoOwnsTheSafe:
		'Elume chưa kiểm tra người ký có phải chủ sở hữu của Safe hay không, và chưa đọc ngưỡng chữ ký của Safe.',
	SigWhetherTheNonceIsCurrent3:
		'Elume chưa đọc nonce hiện tại của Safe; một nonce lớn hơn nonce hiện tại vẫn dùng được về sau.',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'Mã chạy bằng DELEGATECALL hoạt động với tư cách chính Safe. Mô phỏng chạy mã đó một lần, trên trạng thái của một khối; mã đó làm gì ở trạng thái khác, hoặc về sau thông qua những gì nó đã thay đổi, thì chưa biết.',
	SigNothingComesBackToTheOfferer:
		'Không mục phải trả (consideration) nào được trả cho người tạo lệnh: ai khớp lệnh thì lấy các mục được đưa ra, còn mọi khoản thanh toán đều đến tay bên khác.',
	SigWhatTheItemsAreWorth:
		'Elume không biết giá của các mục: hãy so sánh những gì lệnh đưa ra với những gì người tạo lệnh nhận lại.',
	SigWhichTokenIdsACriteriaItemCovers:
		'Một mục criteria khớp với bất kỳ id nào nằm dưới một Merkle root (hoặc mọi id, nếu root là 0); Elume chưa xác định được đó là những id nào.',
	SigWhetherTheCounterIsCurrent:
		'Elume chưa đọc bộ đếm (counter) của người tạo lệnh tại Seaport; nếu bộ đếm tăng lên, lệnh bị hủy.',
	SigWhetherTheItemsCanMove:
		'Seaport (hoặc conduit) cần được người tạo lệnh cấp quyền trên từng token được đưa ra; Elume chưa đọc điều này.',
	SigWhatTheAppDataSays:
		'App data là mã băm của một tài liệu lưu ngoài chuỗi; tài liệu đó có thể chứa hook chạy quanh bước thanh toán và một khoản phí đối tác. Elume chỉ đọc nội dung đó từ một tài liệu mà mã băm do Elume tự tính ra đúng bằng mã băm đã ký (xem mục app data).',
	SigWhetherTheTokensCanMove:
		'Để thanh toán, chủ sở hữu cần cấp quyền cho vault relayer của CoW Protocol trên token bán; Elume chưa đọc điều này.',
	SigTheOrderNeverExpires: 'Maker traits của lệnh không đặt thời điểm hết hạn.',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'Lệnh có kèm extension hoặc các lệnh gọi interaction (gắn vào salt của lệnh); Elume không diễn giải chúng làm gì.',
	SigWhetherTheTokensCanMove2:
		'Router cần được người tạo lệnh cấp quyền trên tài sản maker; Elume chưa đọc điều này.',
	UnlimitedPermit2Allowance:
		'Địa chỉ {spender} có thể chuyển toàn bộ token {token} mà người ký nắm giữ, cho đến khi quyền chi tiêu hết hạn.',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:Quyền chi tiêu token {token} không bao giờ hết hạn. Thời hạn: {until}.|other:Thời hạn của quyền chi tiêu token {token}: {until}.}',
	SpenderCouldTakeAllOwners:
		'Địa chỉ {spender} có thể chuyển toàn bộ số token này của chủ sở hữu, cả số đang có lẫn số nhận thêm về sau.',
	SpenderCouldTakeAllHolders:
		'Địa chỉ {spender} có thể chuyển toàn bộ số token này của người nắm giữ, cả số đang có lẫn số nhận thêm về sau.',
	DelegatecallRunsAsSafe:
		'Nếu được thực thi, mã tại địa chỉ {to} sẽ chạy với tư cách chính Safe, toàn quyền với bộ nhớ lưu trữ và tài sản của Safe.',
	DelegatecallReadsAsTokenCall:
		'Dữ liệu là lệnh gọi hàm {name}, trông như một lệnh gọi token thông thường, nhưng với DELEGATECALL thì chính mã của địa chỉ {to} chạy, với tư cách Safe: dù mã đó làm gì dưới tên {name}, nó có thể ghi đè bộ nhớ lưu trữ của Safe (các chủ sở hữu, implementation) hoặc chuyển tài sản của Safe.',
	ChangesTheSafeItself:
		'Giao dịch gọi hàm {name} của chính Safe: hàm này thay đổi ai kiểm soát Safe, hoặc những bên nào có thể hành động thay cho Safe.',
	OneOwnerAlone:
		'Lệnh gọi đặt ngưỡng chữ ký của Safe thành 1: từ đó, bất kỳ chủ sở hữu nào cũng có thể một mình thực hiện mọi giao dịch từ Safe.',
	OneOwnerAloneAdded:
		'Lệnh gọi đặt ngưỡng chữ ký của Safe thành 1: từ đó, bất kỳ chủ sở hữu nào, kể cả chủ sở hữu được thêm vào ({added}), cũng có thể một mình thực hiện mọi giao dịch từ Safe.',
	TokenSymbolDecimals: '{symbol}, {decimals} chữ số thập phân',
	TokenSymbolNoDecimals: '{symbol} (không báo số chữ số thập phân)',
	TokenNoSymbolDecimals: 'không báo ký hiệu, {decimals} chữ số thập phân',
	TokenAnswersNeither:
		'không trả về kết quả cho cả symbol() lẫn decimals(): có thể đây không phải token',
	AddressNamed: '{address} ({name})',
	FormatIs: '{format}',
	AmountUnlimited: 'không giới hạn',
	RawUnitsParen: '{n} (đơn vị gốc)',
	AmountAtBlock: '{amount} tại khối {block}',
	SignedIsWholeBalance:
		'số lượng đã ký bằng toàn bộ số dư token này của người trả tại khối {block}',
	BalanceUndetermined: 'chưa xác định được: token không trả về kết quả cho balanceOf',
	AuthorizationStateUnused:
		'chưa dùng tại khối {block}: authorizationState là false, nên token chấp nhận chữ ký này một lần',
	AuthorizationStateUsed:
		'authorizationState là true tại khối {block}: nonce này đã được dùng hoặc đã bị hủy, nên token không còn chấp nhận chữ ký này.',
	AuthorizationStateUnanswered:
		'Hợp đồng không trả về kết quả cho authorizationState(authorizer, nonce): chưa xác định được lệnh chuyển đã ký này đã được dùng hay chưa, và có thể hợp đồng không hỗ trợ EIP-3009.',
	TokenNonceCurrent: 'hiện tại: {nonce} là nonce tiếp theo token chờ',
	TokenNonceUsed:
		'Token đang chờ nonce {nonce}; nonce {signed} của chữ ký này đã được dùng, nên không thể nộp chữ ký này nữa.',
	TokenNonceLater:
		'Token đang chờ nonce {nonce}; chữ ký này (nonce {signed}) chỉ dùng được sau khi các nonce trước đó đã được dùng.',
	TokenNonceUnanswered:
		'Hợp đồng không trả về kết quả cho nonces(owner): có thể hợp đồng không hỗ trợ loại permit này.',
	DomainMatches:
		'khớp với {getter} của chính hợp đồng: domain trong yêu cầu chữ ký chính là domain mà hợp đồng này kiểm tra (domain có gắn với một chuỗi hay không là do chính domain quy định, như nêu ở trên)',
	DomainDiffers:
		'Giá trị {getter} của hợp đồng là {theirs}, không phải giá trị {computed} tính từ yêu cầu: chữ ký trên yêu cầu này không xác minh được tại hợp đồng đó (khác tên, phiên bản, chuỗi hoặc hợp đồng).',
	DomainUnanswered: 'Hợp đồng không trả về kết quả cho {getter}.',
	Permit2NotApproved:
		'Người ký chưa cấp quyền cho Permit2 trên token {token}: chừng nào chưa có giao dịch cấp quyền cho Permit2 trên token đó được gửi đi, chữ ký này chưa chuyển được token đó.',
	NonceCurrent: 'hiện tại: {nonce}',
	NonceUnused: 'chưa dùng',
	Permit2NonceUsed:
		'{who} đang chờ nonce {nonce} cho token và bên được cấp quyền này; nonce đã ký {signed} không còn dùng được.',
	Permit2NonceLater: '{who} đang chờ nonce {nonce}; nonce đã ký {signed} chưa dùng được.',
	Permit2NonceMarkedUsed:
		'{who} đã đánh dấu nonce của chữ ký này là đã dùng: chữ ký này không còn dùng được.',
	SignerNotSafeOwner:
		'Địa chỉ {signer} không có trong danh sách chủ sở hữu của Safe: Safe không tính chữ ký này.',
	NoGetOwners: 'Hợp đồng xác minh chữ ký không trả về kết quả cho getOwners().',
	SafeThresholdNeeded: 'cần {n} chữ ký',
	SafeNonceCurrent: 'hiện tại: {nonce}, nonce của giao dịch sẽ được thực thi tiếp theo',
	SafeNonceAlreadyUsed:
		'Nonce của Safe là {nonce}: một giao dịch có nonce {signed} đã được thực thi, nên giao dịch này không thể thực thi nữa.',
	SafeNonceLater:
		'Nonce của Safe là {nonce}: giao dịch này (nonce {signed}) chỉ thực thi được sau các giao dịch đứng trước nó.',
	NftNotOfferers:
		'NFT #{id} của bộ sưu tập {collection} thuộc về địa chỉ {owner}, không phải của người tạo lệnh: chừng nào còn như vậy, lệnh không thể khớp.',
	OperatorMayMoveItems:
		'bên điều hành {operator} có thể chuyển các mục thuộc bộ sưu tập này của người tạo lệnh',
	OperatorNotApproved:
		'Người tạo lệnh chưa cấp quyền cho bên điều hành {operator} trên bộ sưu tập {collection}: các mục được đưa ra không chuyển được cho đến khi người tạo lệnh cấp quyền, nên với tình trạng hiện tại, lệnh không thể khớp.',
	OperatorUnanswered:
		'Bộ sưu tập {collection} không trả về kết quả cho isApprovedForAll: chưa biết các mục có chuyển được hay không.',
	SeaportCancelled:
		'Bộ đếm (counter) của người tạo lệnh là {counter}, không phải {signed} như đã ký: Seaport không còn chấp nhận lệnh này.',
	NoGetCounter: 'Hợp đồng xác minh chữ ký không trả về kết quả cho getCounter().',
	PartyNoCode: '{address}: không có mã tại khối {block}',
	PartyNoCodeSigner: '{address}: không có mã tại khối {block} (người ký)',
	PartyDelegated: '{address}: tài khoản đã ủy quyền (EIP-7702) cho địa chỉ {delegate}',
	PartyContract: '{address}: một hợp đồng ({bytes} byte mã)',
	CodeIsPublishedHere:
		'{name}: mã trùng với mã của bản triển khai {kind} đã công bố ({address}), và đây chính là địa chỉ đó',
	CodeIsPublishedElsewhere:
		'{name}: mã trùng với mã của bản triển khai {kind} đã công bố ({address}), được triển khai lại tại đây',
	DeadlineInDays: 'khoảng {days} ngày tính từ thời điểm của khối {block} ({time}), đọc trên chuỗi',
	DeadlineUnderADay: 'dưới một ngày tính từ thời điểm của khối {block} ({time}), đọc trên chuỗi',
	WhatIsSignedUndetermined:
		'Chưa xác định được: tệp xuất không cho biết Safe nào trên chuỗi nào (thiếu {fields}), trong khi mã băm mà các chủ sở hữu ký được tính từ cả hai thông tin này.',
	FieldsNotSigned:
		'{n|=1:Trường {fields} không thuộc kiểu nào được khai báo, nên không nằm trong nội dung được ký, dù một trang web vẫn có thể hiển thị trường này.|other:Các trường {fields} không thuộc kiểu nào được khai báo, nên không nằm trong nội dung được ký, dù một trang web vẫn có thể hiển thị các trường này.}',
	FormatNotRecognized:
		'Chữ ký này cho phép làm gì là do mã của hợp đồng {contract} quyết định: các trường của thông điệp hiển thị ở trên, nhưng Elume không diễn giải ý nghĩa của chúng.',
	FormatNotRecognizedNoContract:
		'Chữ ký này cho phép làm gì là do mã của hợp đồng kiểm tra chữ ký quyết định: các trường của thông điệp hiển thị ở trên, nhưng Elume không diễn giải ý nghĩa của chúng.',
	DomainNoChainId:
		'Domain không có chainId, nên cùng một chữ ký này hợp lệ trên mọi chuỗi có hợp đồng xác minh chấp nhận domain này.',
	DomainChainNotSigned:
		'Domain có nêu một chuỗi, nhưng kiểu của domain không có chainId, nên chuỗi đó không nằm trong phần được ký: cùng một chữ ký này hợp lệ trên mọi chuỗi có hợp đồng xác minh chấp nhận domain này.',
	OrderBuysPaidElsewhere:
		'Phần lệnh mua về được trả cho địa chỉ {receiver}, không phải cho người ký.',
	OrderReceivesPaidElsewhere:
		'Phần lệnh nhận về được trả cho địa chỉ {receiver}, không phải cho người ký.',
	LibraryMultiSendCallOnly:
		'Mã của địa chỉ đích là {name} (mã băm trùng với mã băm safe-deployments công bố): một thư viện do Safe công bố, dùng để gọi bằng DELEGATECALL; thư viện này chạy lần lượt các lệnh gọi trong loạt, mỗi lệnh gọi đều từ Safe, và từ chối cả loạt nếu có lệnh gọi nào là DELEGATECALL. Thư viện chạy với tư cách Safe, nên việc nó làm chính là việc Safe làm.',
	LibraryMultiSend:
		'Mã của địa chỉ đích là {name} (mã băm trùng với mã băm safe-deployments công bố): một thư viện do Safe công bố, dùng để gọi bằng DELEGATECALL; thư viện này chạy lần lượt các lệnh gọi trong loạt, mỗi lệnh gọi đều từ Safe. Thư viện chạy với tư cách Safe, nên việc nó làm chính là việc Safe làm.',
	LibrarySignMessageLib:
		'Mã của địa chỉ đích là {name} (mã băm trùng với mã băm safe-deployments công bố): một thư viện do Safe công bố, dùng để gọi bằng DELEGATECALL; thư viện này đánh dấu một thông điệp là đã được Safe ký (cho các lần kiểm tra EIP-1271), trong bộ nhớ lưu trữ của Safe. Thư viện chạy với tư cách Safe, nên việc nó làm chính là việc Safe làm.',
	LibraryCreateCall:
		'Mã của địa chỉ đích là {name} (mã băm trùng với mã băm safe-deployments công bố): một thư viện do Safe công bố, dùng để gọi bằng DELEGATECALL; thư viện này triển khai một hợp đồng, với Safe là bên triển khai. Thư viện chạy với tư cách Safe, nên việc nó làm chính là việc Safe làm.',
	LibrarySafeMigration:
		'Mã của địa chỉ đích là {name} (mã băm trùng với mã băm safe-deployments công bố): một thư viện do Safe công bố, dùng để gọi bằng DELEGATECALL; thư viện này chuyển Safe sang một singleton Safe khác đã công bố, và có thể đặt fallback handler cho Safe. Thư viện chạy với tư cách Safe, nên việc nó làm chính là việc Safe làm.',
	LibrarySafeToL2Migration:
		'Mã của địa chỉ đích là {name} (mã băm trùng với mã băm safe-deployments công bố): một thư viện do Safe công bố, dùng để gọi bằng DELEGATECALL; thư viện này chuyển Safe sang phiên bản L2 của singleton. Thư viện chạy với tư cách Safe, nên việc nó làm chính là việc Safe làm.',
	LibraryWithBatch:
		'{library} Loạt này gồm {n} lệnh gọi, không lệnh gọi nào là DELEGATECALL; mô phỏng cho thấy chúng làm gì.',
	UnlimitedPermit2Expired:
		'Chữ ký cấp quyền chi tiêu không giới hạn số lượng đối với token {token}, nhưng quyền đó đã hết hạn lúc {at}, trước khối được đọc: không ai chuyển được gì bằng quyền này.',
	GrantHolds: '{meaning} Điều này đúng nếu {rests}.',
	GrantMeansPermit:
		'Bất kỳ ai có chữ ký này đều có thể nộp nó cho hợp đồng token. Khi đó, hạn mức chi tiêu mà địa chỉ {spender} có trên token của địa chỉ {owner} được đặt thành {unlimited|true:không giới hạn|false:{amount} đơn vị gốc} (thay cho mọi hạn mức hiện có), và bên được cấp quyền có thể chuyển tối đa số lượng đó vào bất cứ lúc nào: bản thân quyền chi tiêu không hết hạn, còn thời hạn chỉ quy định chữ ký này còn nộp được đến khi nào.',
	GrantMeansTransferAuth:
		'{receive|true:Chỉ địa chỉ {to} (người nhận tiền, với tư cách bên gọi receiveWithAuthorization) mới có thể nộp chữ ký này|false:Bất kỳ ai có chữ ký này đều có thể nộp nó} cho hợp đồng token; khi đó hợp đồng token chuyển {unlimited|true:một số lượng không giới hạn|false:{amount} đơn vị gốc} của token này từ địa chỉ {from} sang địa chỉ {to}, một lần duy nhất: sau đó nonce đã được dùng. Chỉ nộp được chữ ký này sau thời điểm ở dòng “Dùng được sau” và trước thời điểm ở dòng “Chỉ dùng được trước thời điểm”.',
	GrantMeansSafeMessage:
		'Khi số chủ sở hữu của Safe (địa chỉ: {safe}) ký nội dung này đạt ngưỡng chữ ký của Safe, hàm isValidSignature (ERC-1271) của Safe trả lời rằng thông điệp bên trong đã được Safe ký: khi đó, mọi hợp đồng chấp nhận chữ ký của Safe trên thông điệp đó đều làm theo thông điệp này. Bản thân thông điệp bên trong không nêu ý nghĩa của nó.',
	GrantMeansAuthority:
		'Bất kỳ ai có chữ ký này đều có thể nộp nó cho hợp đồng đích ({at}, hàm {function}); khi đó địa chỉ {who} có thể hành động thay cho {signer|true:người ký|false:địa chỉ {owner}} tại đó: {scope}',
	GrantMeansAuthorityRevoked:
		'Bất kỳ ai có chữ ký này đều có thể nộp nó cho hợp đồng đích ({at}, hàm {function}); khi đó địa chỉ {who} mất quyền hành động thay cho {signer|true:người ký|false:địa chỉ {owner}} tại đó.',
	ScopeComet:
		'tại Compound III (Comet; allowBySig nằm trong extension CometExt của Comet), bên quản lý (manager) có thể rút và chuyển tài sản cơ sở (base asset) và tài sản thế chấp của tài khoản, và vay đứng tên tài khoản này (hasPermission của Comet).',
	ScopeMorpho:
		'tại Morpho Blue, một địa chỉ được cho phép có thể rút tài sản, vay và rút tài sản thế chấp thay cho tài khoản (_isSenderAuthorized của Morpho).',
	ScopeAave:
		'tại Aave V3, bên được ủy quyền vay có thể vay bằng tín dụng của bên ủy quyền, tối đa số lượng đã ký (ủy quyền vay): khoản nợ thuộc về bên ủy quyền.',
	GrantMeansCancelAuth:
		'Bất kỳ ai có chữ ký này đều có thể nộp nó cho hợp đồng token; khi đó hợp đồng token đánh dấu lệnh chuyển của địa chỉ {authorizer} với nonce này là đã dùng: lệnh chuyển đó không nộp được nữa.',
	GrantMeansDaiAllowed:
		'Bất kỳ ai có chữ ký này đều có thể nộp nó cho hợp đồng token. Khi đó, hạn mức chi tiêu mà địa chỉ {spender} có trên token của địa chỉ {holder} được đặt thành giá trị lớn nhất của uint256 (không giới hạn), và bên được cấp quyền có thể dùng hạn mức này vào bất cứ lúc nào.',
	GrantMeansDaiRevoked:
		'Bất kỳ ai có chữ ký này đều có thể nộp nó để đặt về 0 hạn mức chi tiêu mà địa chỉ {spender} có trên token của địa chỉ {holder}.',
	GrantMeansPermit2Allowance:
		'Bất kỳ ai có chữ ký này đều có thể nộp nó cho Permit2 cho đến thời hạn của chữ ký. Khi đó Permit2 cho phép địa chỉ {spender} chuyển token {token} của người ký qua Permit2, {unlimited|true:không giới hạn số lượng|false:tối đa {amount} đơn vị gốc}, cho đến khi quyền chi tiêu hết hạn; mỗi lần chuyển đều trừ vào hạn mức{largest|true:, nhưng hạn mức không giới hạn thì không bao giờ giảm|false:}.',
	GrantMeansPermit2Transfer:
		'Chỉ địa chỉ {spender} mới có thể dùng chữ ký này, một lần duy nhất, cho đến thời hạn, để chuyển token {token} ({unlimited|true:không giới hạn số lượng|false:tối đa {amount} đơn vị gốc}) từ người ký đến một địa chỉ do bên này chọn: người nhận không nằm trong nội dung được ký.',
	GrantMeansUniswapXRejected:
		'Reactor từ chối lệnh này theo đúng nội dung đã ký: {reasons}. Reactor không dùng được chữ ký này, nên chữ ký này không làm chuyển tài sản nào.',
	GrantMeansUniswapX:
		'Cho đến thời hạn của lệnh, bên khớp lệnh có thể cho reactor khớp lệnh này, một lần duy nhất: reactor lấy token {token} ({unlimited|true:không giới hạn số lượng|false:tối đa {amount} đơn vị gốc}) từ địa chỉ {swapper} qua Permit2 và giao cho bên khớp lệnh, {pays|UniswapXPaysNothing:bên này không phải trả gì (lệnh không có đầu ra)|other:bên này phải trả, trong cùng giao dịch đó, {pays}}; nếu bất kỳ đầu ra nào không đủ, toàn bộ lần khớp thất bại (revert). Trong các giới hạn này, số lượng cụ thể phụ thuộc vào thời điểm khớp lệnh{cosigner|true: và vào bên đồng ký (cosigner)|false:}.',
	UniswapXPays:
		'{unlimited|true:một số lượng không giới hạn|false:ít nhất {amount} đơn vị gốc} (token {token}) cho địa chỉ {to}',
	UniswapXPaysNothing: 'không gì cả (lệnh không có đầu ra)',
	UxRejectInputAbove: 'số lượng bắt đầu của đầu vào lớn hơn số lượng kết thúc (IncorrectAmounts)',
	UxRejectOutputBelow:
		'có một đầu ra có số lượng bắt đầu nhỏ hơn số lượng kết thúc (IncorrectAmounts)',
	UxRejectBothDecay: 'cả đầu vào lẫn một đầu ra đều có đường cong giảm dần (InputAndOutputDecay)',
	UxRejectEndBeforeStart:
		'đường cong giảm dần kết thúc trước khi bắt đầu (OrderEndTimeBeforeStartTime)',
	UxRejectDeadlineBeforeEnd:
		'thời hạn của lệnh đến trước khi đường cong giảm dần kết thúc (DeadlineBeforeEndTime)',
	UxRejectCurve: 'có một đường cong giảm dần có hơn 16 điểm (InvalidDecayCurve)',
	UxRejectReactor:
		'lệnh ghi reactor là địa chỉ {reactor}, không phải bên được cấp quyền (InvalidReactor)',
	UxRejectToken:
		'khoản chuyển đã ký là token {signed}, không phải token {input} là đầu vào của lệnh',
	UxRejectAmount:
		'khoản chuyển đã ký là tối đa {signed} đơn vị gốc, không phải đầu vào lớn nhất của lệnh ({input})',
	UxRejectNonce: 'nonce đã ký không phải nonce của lệnh',
	UxRejectDeadline: 'thời hạn đã ký không phải thời hạn của lệnh',
	UxRejectedNotFillable:
		'{reasons^}. Những gì lệnh hiển thị không phải là thứ có thể thực thi: reactor dựng khoản chuyển từ lệnh và kiểm tra nó, nên không dùng được chữ ký này cho lệnh này.',
	GrantMeansSafeTx:
		'Chữ ký này là xác nhận của một chủ sở hữu cho đúng giao dịch này (nonce này). Khi đã có đủ chủ sở hữu xác nhận (đạt ngưỡng chữ ký của Safe), bất kỳ ai cũng có thể thực thi giao dịch, và Safe {delegate|true:thực hiện DELEGATECALL tới địa chỉ {to}|false:gọi địa chỉ {to}}{data|true: với dữ liệu ở trên|false:}{paid|true:, rồi trả một khoản hoàn phí gas cho {receiver|WhoeverExecutesIt:{receiver}|other:địa chỉ {receiver}}: {refund}|false:}.',
	GrantMeansSeaportRestricted:
		'{offerer|true:Người tạo lệnh|false:Chính zone}, hoặc bất kỳ ai được zone {zone} cho phép, có thể khớp lệnh trong thời gian lệnh còn hiệu lực (lệnh có hạn chế, theo định nghĩa FULL_RESTRICTED và PARTIAL_RESTRICTED của Seaport) và nhận từ người tạo lệnh mọi mục được đưa ra, với điều kiện mỗi mục phải trả (consideration) đều được trả cho người nhận của mục đó trong cùng lần khớp.',
	GrantMeansSeaportOpen:
		'Ai khớp lệnh trong thời gian lệnh còn hiệu lực (bất kỳ ai: loại lệnh không hạn chế điều này) đều nhận từ người tạo lệnh mọi mục được đưa ra, với điều kiện mỗi mục phải trả (consideration) đều được trả cho người nhận của mục đó trong cùng lần khớp.',
	GrantMeansCowSell:
		'Cho đến khi lệnh hết hạn, các solver có thể thanh toán lệnh này: bán tối đa {sell_amount} đơn vị gốc của token {sell} (cộng thêm phí tối đa {fee}) để lấy ít nhất {buy_amount} đơn vị gốc của token {buy}, trả cho {owner|true:chủ sở hữu lệnh|false:địa chỉ {to}}.',
	GrantMeansCowBuy:
		'Cho đến khi lệnh hết hạn, các solver có thể thanh toán lệnh này: mua đúng {buy_amount} đơn vị gốc của token {buy}, trả cho {owner|true:chủ sở hữu lệnh|false:địa chỉ {to}}, bằng tối đa {sell_amount} đơn vị gốc của token {sell} (cộng thêm phí tối đa {fee}).',
	GrantMeansCowKindUnknown:
		'Loại của lệnh là {kind}, không phải sell cũng không phải buy: hợp đồng thanh toán từ chối lệnh này.',
	GrantMeansOneInchExtension:
		'Cho đến khi lệnh hết hạn, bên được phép khớp lệnh (xem ở trên) có thể lấy tài sản của người tạo lệnh, đổi lại bằng tài sản mà lệnh yêu cầu; lệnh có extension, và extension có thể thay đổi các số lượng, nên tỷ giá đã ký không phải là giới hạn (xem bên dưới).',
	GrantMeansOneInch:
		'Cho đến khi lệnh hết hạn, bên được phép khớp lệnh (xem ở trên) có thể lấy tài sản của người tạo lệnh, đổi lại bằng tài sản mà lệnh yêu cầu, theo tỷ giá đã ký; khớp một phần thì lấy một phần tương ứng, trừ khi lệnh không cho khớp một phần.',
	RestsEip2612: 'token làm đúng đặc tả EIP-2612',
	RestsEip3009: 'token làm đúng đặc tả EIP-3009',
	RestsSafeFallbackHandler:
		'fallback handler của Safe này là CompatibilityFallbackHandler, đúng như bản Safe đã công bố',
	RestsPublishedSource: 'hợp đồng làm đúng như mã nguồn đã công bố của nó',
	RestsDaiPermit:
		'token làm đúng permit của DAI (allowed: giá trị lớn nhất của uint256, nếu không thì 0; expiry 0: không có thời hạn)',
	RestsPermit2Allowance:
		'hợp đồng xác minh chữ ký đúng là Permit2 như bản đã công bố (AllowanceTransfer)',
	RestsPermit2Signature:
		'hợp đồng xác minh chữ ký đúng là Permit2 như bản đã công bố (SignatureTransfer)',
	RestsNotPermit2:
		'hợp đồng xác minh chữ ký hoạt động giống Permit2, nhưng ở đây thì không (xem phần rủi ro)',
	RestsUniswapX:
		'bên được cấp quyền đúng là hợp đồng {reactor} của UniswapX như bản đã công bố, tại địa chỉ mà UniswapX liệt kê cho mạng có chain ID {chain} (theo danh sách của Elume; Elume chưa kiểm tra mã tại địa chỉ đó có đúng là reactor này hay không){canonical|true:|false:, và hợp đồng xác minh chữ ký hoạt động giống Permit2, nhưng ở đây thì không (xem phần rủi ro)}',
	RestsSafeVersion: 'Safe tại địa chỉ xác minh là Safe 1.1.1 trở lên, như bản đã công bố',
	RestsSeaport: 'hợp đồng xác minh chữ ký đúng là Seaport như bản đã công bố',
	RestsNotSeaport:
		'hợp đồng xác minh chữ ký hoạt động giống Seaport, nhưng ở đây thì không (xem phần rủi ro)',
	RestsCow:
		'hợp đồng xác minh chữ ký đúng là hợp đồng thanh toán của CoW Protocol như bản đã công bố (GPv2Order)',
	RestsNotCow:
		'hợp đồng xác minh chữ ký hoạt động giống hợp đồng thanh toán của CoW Protocol, nhưng ở đây thì không (xem phần rủi ro)',
	RestsOneInch:
		'hợp đồng xác minh chữ ký là router của 1inch, và maker traits của lệnh được sắp xếp như MakerTraitsLib mà giao thức công bố mô tả (đọc từ mã nguồn, chưa đối chiếu với mã đã triển khai)',
	RestsNotOneInch:
		'hợp đồng xác minh chữ ký hoạt động giống router của 1inch, nhưng ở đây thì không (xem phần rủi ro)',
	OrderPaysTheOfferer:
		'Với {n} mục mà lệnh đưa ra, theo nội dung đã ký, lệnh trả cho người tạo lệnh {back}. Elume không biết giá ở đây: hãy so sánh giá trị của các mục này với số đó.',
	SigDeadlineFarOff:
		'Hạn chót của chữ ký này là {time}: trước thời điểm đó, có thể nộp nó vào bất cứ lúc nào, cho đến khi nonce của nó được dùng.',
	CancelPermitNonce:
		'Cho đến khi được nộp, chữ ký này vẫn dùng được đến hạn chót. Đặt hạn mức về 0 không hủy được nó: việc đó giữ nguyên nonce permit của chủ sở hữu, nên sau đó vẫn có thể nộp chữ ký này. Chỉ dùng hết nonce đó mới hủy được nó: nộp một permit khác của chủ sở hữu với cùng nonce (EIP-2612 và DAI không định nghĩa hàm nào để hủy permit).',
	CancelPermit2Allowance:
		'Cho đến khi được nộp, chữ ký này vẫn dùng được đến hạn chót. Thu hồi hạn mức Permit2 (approve về 0, hoặc lockdown) không hủy được nó: cả hai đều không đổi nonce mà nó đã ký, và nộp nó sau đó sẽ đặt lại hạn mức. Gọi {function} của Permit2 từ tài khoản của người ký sẽ hủy nó bằng cách đẩy nonce đó lên.',
	CancelPermit2Unordered:
		'Cho đến khi được dùng, chữ ký này vẫn dùng được đến hạn chót, dù thu hồi hạn mức nào. Gọi {function} của Permit2 từ tài khoản của người ký sẽ hủy nó bằng cách đánh dấu nonce của nó là đã dùng.',
	SafeModuleActsAlone:
		'Lệnh gọi bật {module} làm module của Safe: từ đó địa chỉ này có thể thực hiện bất kỳ giao dịch nào từ Safe (execTransactionFromModule), chuyển đi bất cứ thứ gì Safe nắm giữ, mà không cần chữ ký của chủ sở hữu nào, cho đến khi module bị tắt.',
	UxEveryOutputToOthers:
		'Mọi đầu ra đều trả cho địa chỉ khác, không có đầu ra nào cho người ký: {outputs}.',
	UxOutputTo: 'ít nhất {amount} token {token} cho {to}',
	FormatNotContractDetail:
		'Thông điệp có định dạng của {what}, nhưng domain của nó ghi {at}, không phải hợp đồng chính thức của {what}. Chỉ mã tại {at} quyết định chữ ký này làm gì ở đó.',
	RecipientNotSigned: 'Bên được cấp quyền ({spender}) quyết định token đi đâu khi dùng chữ ký.',
	WitnessSigned: 'một {kind}, hiển thị trong thông điệp ở trên',
	WitnessNotInterpreted:
		'Witness ({kind}) được ký cùng với lệnh chuyển; nó ràng buộc điều gì (một lệnh, các đầu ra, người nhận) do mã của bên được cấp quyền quyết định và không được diễn giải ở đây.'
} satisfies Partial<Record<MsgKey, Template>>;
