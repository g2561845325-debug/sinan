# 在场公司库 · 2026-12-13

当前目录有 6,691 条可检索档案，其中 5,790 条有公开人数或达到门槛的下限依据。其余 901 条来自重点类别和已选学校，不展示人数。统计单位为应用内档案，集团、品牌与签约法人可能不同。地区有时只精确到省份。

## 收录规则

- 已知人数小于 100 时排除，包括重点企业。100 人可收录。一般企业必须同时有公开人数依据。专精特新称号不能代替人数。
- 人数未知时只保留大型国企、上市公司、在华知名外企、独角兽和选定的国际学校。新档案的类别、人数来源和人数下限分别存放于 categories、countSource 和 employeeCount。非精确值通过 countQualifier 标明。
- [上市公司资料示例](https://emweb.eastmoney.com/PC_HSF10/CompanySurvey/Index?code=SZ000001&type=web) 使用东方财富公开公司概况的在职员工数。5,582 条 A 股资料中，27 条低于 100 人。其他人数来自财富榜和单独披露，可能是集团口径或历史下限。核对时请查阅档案的来源链接。
- 类别参考[国资委央企名录](https://wap.sasac.gov.cn/n2588045/n27271785/n27271792/c14159097/content.html)和[胡润全球独角兽榜](https://www.hurun.net/zh-CN/Info/Detail?num=E9GMNPY37G4Q)。榜单仅代表当期入选情况。央企、国企、上市及独角兽等类别可能重叠。
- 新增 2,789 个档案 ID。旧目录暂不符合条件的 8,368 条保存在 scripts/directory-archive.json，搜索和导入均不读取。已导入的旧数据无需物理删除。正式目录不含演示公司。

## 历史资料来源（筛选前）

下表按去重后首次收录的来源计数。只取公开企业信息。产品、集团和常用简称供关联搜索，不作为劳动关系证明。

| 来源 | 新增 | 取用字段 |
| --- | ---: | --- |
| [深交所](https://www.szse.cn/market/product/stock/list/index.html) · 使用共同仓库 [2ccc291 的名录快照](https://github.com/wanghaha-GGbond/sinan/blob/2ccc29174773949f0209b4c048cab50ec9982263/apps/web/src/db/migrations/0028_expand_company_directory.sql) | 2,899 | 代码、中英文名称、简称、行业、地区 |
| [2026《财富》中国500强](https://caifuzhongwen.com/fortune500/rankings/china500/2026/) | 386 | 企业名称、行业、所在地区 |
| [中国互联网协会 2025 年指数报告](https://www.isc.org.cn/profile/2025/12/29/f531871d-ded7-4502-bb26-6d829f12707a.pdf) | 100 | 附件 1 至 3 中的企业、地区和部分品牌 |
| [上海 2025 年第四批](https://www.sheitc.sh.gov.cn/cyfz/20260310/d03138b7ab2a4a168aa263955ec28326.html) | 3,827 | 名称、所在区，排除更名对照表 |
| [上海 2025 年第一批](https://sheitc.sh.gov.cn/cyfz/20250701/0fea05d08e6a45d89a358ff7d4d1c4f5.html) | 1,151 | 名称、所在区 |
| [北京 2026 年第二批](https://jxj.beijing.gov.cn/jxdt/tzgg/202612/t20261211_4983521.html) | 297 | 名称、所在区 |
| [北京 2025 年第三季度](https://jxj.beijing.gov.cn/jxdt/tzgg/202512/t20251224_4360756.html) | 759 | 名称、所在区 |
| [广东 2025 年认定名单](https://www.heyuan.gov.cn/hysgxj/gkmlpt/content/0/691/post_691055.html) | 2,253 | 附件 1 的企业名称、地区 |

规范化全半角、空格和常用标点后按企业名称去重。顺丰、中兴通讯、科大讯飞、海康威视沿用旧 ID。其他新增深交所企业沿用原名录 ID，新来源采用由规范化名称生成的 UUID v5。行业缺失的中小企业以原名录类别展示，未推测经营范围。没有补写评价、分数、认证状态、联系方式和邮箱域名。

## 12 月 13 日新增的 308 条资料

| 来源 | 条数 |
| --- | ---: |
| [中国中铁 · 主要控股子公司](https://www.crec.cn/web/articleFileDir/2026-04/16/bf483b4bc3524bfcbfcabe3c52b9f588.pdf#page=50) | 47 |
| [中国铁建 · 2025 年报](https://static.cninfo.com.cn/finalpage/2026-03-31/1225052234.PDF#page=319) | 31 |
| [中国建筑 · 2025 年报](https://www.cscec.com/tzzgxnew/dqbg_new/202604/P020260417798519591498.pdf#page=298) | 13 |
| [国铁集团 · 下属企业](https://static.sse.com.cn/disclosure/bond/announcement/corporate/c/new/2025-06-18/127996_20250618_X8D0.pdf#page=16) | 19 |
| [北京市政府 · 外籍人员子女学校](https://english.beijing.gov.cn/livinginbeijing/educationforchildren/202301/t20230109_2894526.html) | 17 |
| [上海市教委 · 外籍人员子女学校名录](https://edu.sh.gov.cn/UserFiles/File/wjznzw.pdf#page=26) | 24 |
| [广州市教育局 · 学校名单](https://jyj.gz.gov.cn/yw/tzgg/content/post_10161199.html) | 20 |
| [香港教育局 · 学校资料](https://data.gov.hk/en-data/dataset/hk-edb-schinfo-school-location-and-information/resource/90c993fd-18f0-49f6-8ae3-9ac6e7dc807d) | 49 |
| [深圳市政府 · 国际学校](https://www.sz.gov.cn/en_szgov/life/education/international/) | 8 |
| [贝赛思 · 中国校区](https://www.basischina.com/) | 6 |
| [惠灵顿教育集团 · 成员学校](https://www.wellingtoncollege.cn/zh_cn/our-family-of-schools/) | 2 |
| [德威国际学校](https://www.dulwich.org/zh/dulwich-life/2026-ib-results-from-dulwich-college-international) | 2 |
| [上海市外商投资协会 · 外商投资企业名单](https://www.shfia.cn/uploads/20260121/429e5c01e92bcc963e8b8dd472786349.pdf#page=22) | 49 |
| [南京国际学校](https://www.nischina.org/)和[杭州国际学校](https://www.his-china.org/) | 2 |
| 中国区品牌官网，链接见各条 website | 19 |

在华外企按本地实体或品牌检索，城市代表收录单位所在城市或品牌在华办公城市之一。品牌档案不填法人名称。国际学校、港澳子弟学校和国际部分别标注。香港按学校合并不同学段，保留繁体名称。名称、校区及学段以来源发布时为准。学校与企业共用查找入口，检索别名包含地区和类别。英文简称不作为雇佣或隶属关系证明。

原有 386 家《财富》中国 500 强企业补充榜单所列员工总数，口径为榜单主体，非本地分支人数。官网及集团标志见[图标来源](company-logo-sources.md)。页面从本地静态文件加载标志，缺图时显示名称简写。

## 国际教育和其他行业补充

新增 257 条，包含 39 所学校或课程项目，另有 218 条企业及品牌资料。20 条已有档案补充了别名、官网或业务信息。使用地区名录、行业名录及官网核实名称和品牌关系。城市表示所在地或主要经营地之一。若名录仅列品牌，保留空的登记名称。

[深圳国际预科书院](https://www.sifc.net.cn/page/753727/)和深圳国际交流书院各有独立档案。[剑桥文理与剑桥艺术中国](https://www.catschina.cn/)按上海校区合并两个项目的搜索别名，企业名称取自官网所列主体。国际课程班、双语学校和国际学校可用同一关键词检索，卡片标明类型。

| 来源 | 新增 |
| --- | ---: |
| [深圳国际学校及课程项目 · 分区名录](https://www.quzexiao.com/articles/shenzhen-international-schools-curriculum-fees-boarding-guide) | 25 |
| [上海市教育考试院 · 2026 年国际课程班及中外合作办学](https://www.shmeea.edu.cn/download/20260529/8.pdf) | 11 |
| [中国烹饪协会 · 2025 年餐饮企业名单](https://resource.emagecompany.com/entertainments/2025repast100.html) | 48 |
| [中国连锁经营协会 · 2026 年连锁零售企业名单](https://www.euobiz.cn/retail/china-chain-top100-2026.html) | 56 |
| [2025 年度中国医药工业企业名单](https://finance.sina.com.cn/wm/2026-07-12/doc-inihsisv4265170.shtml) | 51 |
| [中国民航局 · 运输航空公司名录](https://www.caac.gov.cn/PHONE/GYMH/MHGK/HKGS/index.html) | 43 |
| [酒店集团及总部城市名录](https://www.chinabaogao.com/jingzheng/202605/795019.html) | 10 |
| 学校及品牌官网 | 13 |

## 本地和数据库

在 apps/web 下执行 `node scripts/import-company-directory.mjs` 可离线验证 ID、名称和条数。启动本地预览后，执行 `node --test scripts/company-directory.test.mjs` 检查查找、详情、筛选与分页。测试默认使用 127.0.0.1 的 3001 端口，可通过 PREVIEW_ORIGIN 指定其他本地地址。

无数据库时开发版从服务器端 JSON 读取。配置了数据库时仅查询可公开的数据库记录。需要导入时，在目标环境配置 DATABASE_URL 后执行 `node scripts/import-company-directory.mjs --apply`。导入以事务执行，检查所有状态的已占用名称、ID 和代码，跳过冲突，仅对 ID 和名称匹配、可公开且未认领的导入记录及平台种子补充别名和缺失字段。实际新增数会随已有记录而变。导入不创建用户评价，也不修改排行榜规则。
