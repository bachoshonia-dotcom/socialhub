import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const img = (seed: string, w = 1000, h = 750) => `https://picsum.photos/seed/${seed}/${w}/${h}`;
const avatar = (n: number) => `https://i.pravatar.cc/300?img=${n}`;
const VIDEO = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/";
const ago = (h: number) => new Date(Date.now() - h * 3600_000);
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

const USERS = [
  { firstName: "Giorgi", lastName: "Beridze", email: "demo@socialhub.com", img: 12, city: "Tbilisi", hometown: "Kutaisi", work: "Frontend Developer at TechHub", education: "Tbilisi State University", bio: "Building things for the web 🚀 Coffee • Code • Mountains", relationship: "Single" },
  { firstName: "Nino", lastName: "Kapanadze", email: "nino@socialhub.com", img: 47, city: "Tbilisi", hometown: "Tbilisi", work: "UX Designer at Pixel Studio", education: "Free University", bio: "Designing delightful experiences ✨", relationship: "In a relationship" },
  { firstName: "Luka", lastName: "Maisuradze", email: "luka@socialhub.com", img: 15, city: "Batumi", hometown: "Batumi", work: "Photographer", education: "Batumi Art University", bio: "📸 Capturing the Black Sea", relationship: "Single" },
  { firstName: "Mariam", lastName: "Gelashvili", email: "mariam@socialhub.com", img: 32, city: "Tbilisi", hometown: "Telavi", work: "Product Manager at CloudNine", education: "ISET", bio: "Wine lover 🍷 from Kakheti", relationship: "Married" },
  { firstName: "Davit", lastName: "Lomidze", email: "davit@socialhub.com", img: 13, city: "Kutaisi", hometown: "Kutaisi", work: "Backend Engineer", education: "Kutaisi University", bio: "Rust & Go enthusiast", relationship: "Single" },
  { firstName: "Ana", lastName: "Tsiklauri", email: "ana@socialhub.com", img: 44, city: "Tbilisi", hometown: "Mtskheta", work: "Doctor at City Hospital", education: "Tbilisi Medical University", bio: "Saving lives & running marathons 🏃‍♀️", relationship: "Single" },
  { firstName: "Saba", lastName: "Japaridze", email: "saba@socialhub.com", img: 59, city: "Tbilisi", hometown: "Gori", work: "Chef at Supra House", education: "Culinary Institute", bio: "Khachapuri is life 🧀", relationship: "Engaged" },
  { firstName: "Tamar", lastName: "Abashidze", email: "tamar@socialhub.com", img: 45, city: "Batumi", hometown: "Batumi", work: "Musician", education: "Conservatory", bio: "🎹 Piano & jazz", relationship: "Single" },
  { firstName: "Levan", lastName: "Chikovani", email: "levan@socialhub.com", img: 53, city: "Tbilisi", hometown: "Zugdidi", work: "Startup Founder", education: "GIPA", bio: "Building the future of fintech in Georgia", relationship: "Married" },
  { firstName: "Elene", lastName: "Dolidze", email: "elene@socialhub.com", img: 49, city: "Rustavi", hometown: "Rustavi", work: "Teacher", education: "Ilia State University", bio: "Books, cats and tea 📚🐈", relationship: "Single" },
];

async function main() {
  // The seed wipes every table — never run it against production by accident.
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SEED !== "true")
    throw new Error("Refusing to seed in production (set ALLOW_SEED=true to override)");
  console.log("🧹 Clearing database…");
  await prisma.$transaction([
    prisma.notification.deleteMany(), prisma.message.deleteMany(), prisma.conversationParticipant.deleteMany(),
    prisma.conversation.deleteMany(), prisma.storyView.deleteMany(), prisma.story.deleteMany(),
    prisma.like.deleteMany(), prisma.comment.deleteMany(),
    prisma.savedPost.deleteMany(), prisma.hiddenPost.deleteMany(), prisma.report.deleteMany(), prisma.postTag.deleteMany(),
    prisma.post.deleteMany(), prisma.groupMember.deleteMany(), prisma.group.deleteMany(),
    prisma.friendship.deleteMany(), prisma.follow.deleteMany(),
    prisma.listing.deleteMany(), prisma.pageFollow.deleteMany(), prisma.page.deleteMany(),
    prisma.eventResponse.deleteMany(), prisma.event.deleteMany(),
    prisma.passwordResetToken.deleteMany(), prisma.pushToken.deleteMany(), prisma.user.deleteMany(),
  ]);

  console.log("👤 Users…");
  const passwordHash = await bcrypt.hash("password123", 12);
  const today = new Date();
  const users = [];
  for (const [i, u] of USERS.entries()) {
    // Mariam's birthday is today, Davit's in 3 days — so the Birthdays widget has data
    const bday = i === 3 ? new Date(1994, today.getMonth(), today.getDate())
      : i === 4 ? new Date(1996, today.getMonth(), today.getDate() + 3)
      : new Date(1990 + i, (i * 3) % 12, 5 + i);
    users.push(await prisma.user.create({
      data: {
        firstName: u.firstName, lastName: u.lastName, email: u.email, passwordHash,
        avatarUrl: avatar(u.img), coverUrl: img(`cover-${u.firstName}`, 1600, 600), bio: u.bio, city: u.city,
        hometown: u.hometown, job: u.work, education: u.education, relationship: u.relationship, birthday: bday,
        onboarded: true, lastActiveAt: i % 3 === 0 ? new Date() : ago(i),
        createdAt: new Date(Date.now() - (i === 0 ? 40 : 27 - i * 2.5) * 86400_000), // spread sign-ups for the admin chart
      },
    }));
  }
  const [me, nino, luka, mariam, davit, ana, saba, tamar, levan, elene] = users;

  console.log("🤝 Friendships…");
  const accepted: [typeof me, typeof me][] = [
    [me, nino], [me, luka], [me, mariam], [me, davit], [me, ana], [me, saba],
    [nino, luka], [nino, mariam], [nino, tamar], [luka, tamar], [mariam, levan], [davit, levan], [ana, elene], [saba, elene], [tamar, levan],
  ];
  for (const [a, b] of accepted) await prisma.friendship.create({ data: { requesterId: a.id, receiverId: b.id, status: "accepted" } });
  await prisma.friendship.create({ data: { requesterId: tamar.id, receiverId: me.id } }); // incoming
  await prisma.friendship.create({ data: { requesterId: elene.id, receiverId: me.id } }); // incoming
  await prisma.friendship.create({ data: { requesterId: me.id, receiverId: levan.id } }); // outgoing
  for (const u of [nino, luka, mariam]) await prisma.follow.create({ data: { followerId: me.id, followingId: u.id } });
  await prisma.follow.create({ data: { followerId: tamar.id, followingId: me.id } });

  console.log("👥 Groups…");
  const groupsData = [
    { name: "Tbilisi Developers", description: "Community for software developers in Tbilisi. Share jobs, meetups and knowledge.", privacy: "public", creator: me, members: [nino, davit, levan, mariam] },
    { name: "Georgian Food Lovers 🍇", description: "Khinkali, khachapuri, churchkhela — share recipes and restaurant tips!", privacy: "public", creator: saba, members: [me, mariam, ana, elene, nino] },
    { name: "Hiking in the Caucasus", description: "Trips to Kazbegi, Svaneti, Tusheti and beyond. Safety first!", privacy: "public", creator: luka, members: [me, ana, tamar, davit] },
    { name: "Photography Club", description: "Critiques, gear talk and weekly photo challenges.", privacy: "private", creator: luka, members: [tamar, nino] },
    { name: "Startup Georgia", description: "Founders, investors and builders in the Georgian startup ecosystem.", privacy: "private", creator: levan, members: [me, mariam, davit] },
  ];
  const groups = [];
  for (const [i, g] of groupsData.entries()) {
    groups.push(await prisma.group.create({
      data: {
        name: g.name, description: g.description, privacy: g.privacy, coverUrl: img(`group-${i}`, 1600, 600), ownerId: g.creator.id,
        members: { create: [{ userId: g.creator.id, role: "admin" }, ...g.members.map((m) => ({ userId: m.id }))] },
      },
    }));
  }
  await prisma.groupMember.create({ data: { groupId: groups[0].id, userId: elene.id, status: "pending" } });

  console.log("📝 Posts…");
  type Privacy = "public" | "friends" | "only_me";
  const postsData: { author: typeof me; content: string; images?: string[]; feeling?: string; location?: string; group?: number; privacy?: Privacy; h: number }[] = [
    { author: nino, content: "Just finished the redesign of our mobile app 🎉 Feedback welcome!", images: [img("design1"), img("design2")], feeling: "🥳 excited", h: 1 },
    { author: luka, content: "Sunset in Batumi never gets old 🌅", images: [img("batumi1"), img("batumi2"), img("batumi3")], location: "Batumi Boulevard", h: 2 },
    { author: mariam, content: "Rtveli season in Kakheti 🍇🍷 Nothing beats harvesting grapes with family.", images: [img("grapes1"), img("grapes2"), img("grapes3"), img("grapes4"), img("grapes5")], location: "Telavi, Kakheti", h: 3 },
    { author: davit, content: "Hot take: you don't need microservices for your 10-user app. A well-structured monolith will take you very far.", privacy: "friends", h: 4 },
    { author: ana, content: "Finished the Tbilisi Marathon in 3:42! 🏃‍♀️ Thank you to everyone who cheered for us.", images: [img("marathon")], feeling: "💪 motivated", privacy: "friends", h: 5 },
    { author: saba, content: "New menu item: Adjarian khachapuri with truffle 🧀✨ Come try it this weekend!", images: [img("khachapuri1"), img("khachapuri2")], location: "Supra House", h: 6 },
    { author: me, content: "Started learning Next.js 14 App Router this week. Server components are a game changer!", feeling: "🤔 thoughtful", h: 7 },
    { author: tamar, content: "Playing live at Jazz Club Batumi this Friday 🎹 Who's coming?", images: [img("jazz")], h: 9 },
    { author: levan, content: "We just closed our seed round! 🚀 Hiring 3 engineers in Tbilisi — DM me.", feeling: "🙏 thankful", privacy: "friends", h: 11 },
    { author: elene, content: "Current read: 'The Knight in the Panther's Skin' — still timeless after 800 years 📚", images: [img("books")], h: 13 },
    { author: nino, content: "Weekend coffee spots in Sololaki — any recommendations? ☕", h: 16 },
    { author: luka, content: "Gergeti Trinity Church at dawn. Worth the 4am alarm.", images: [img("kazbegi1"), img("kazbegi2"), img("kazbegi3"), img("kazbegi4")], location: "Stepantsminda", h: 20 },
    { author: me, content: "Throwback to our team trip to Svaneti 🏔️", images: [img("svaneti1"), img("svaneti2"), img("svaneti3")], location: "Mestia", privacy: "friends", h: 26 },
    { author: mariam, content: "Product tip: talk to 5 users before writing a single line of code.", h: 30 },
    { author: davit, content: "Anyone going to DevFest Tbilisi next month?", group: 0, h: 34 },
    { author: saba, content: "Secret to perfect khinkali: 19 folds minimum. Not negotiable. 🥟", group: 1, images: [img("khinkali")], h: 40 },
    { author: ana, content: "Planning a Tusheti trip in July. Looking for 3 more people!", group: 2, images: [img("tusheti")], h: 44 },
    { author: me, content: "Meetup this Thursday at Fabrika: 'Building realtime apps with Next.js'. Everyone welcome!", group: 0, location: "Fabrika Tbilisi", h: 50 },
    { author: tamar, content: "New song dropping next week 🎶", feeling: "😊 happy", privacy: "only_me", h: 60 },
    { author: levan, content: "The Georgian startup ecosystem has grown 3x in 5 years. Proud to be part of it.", group: 4, h: 72 },
  ];
  const posts = [];
  for (const p of postsData) {
    posts.push(await prisma.post.create({
      data: {
        userId: p.author.id, content: p.content, mediaUrls: p.images ?? [], mediaType: p.images?.length ? "image" : "text",
        feeling: p.feeling, location: p.location, privacy: p.privacy ?? "public",
        groupId: p.group !== undefined ? groups[p.group].id : null, createdAt: ago(p.h), updatedAt: ago(p.h),
      },
    }));
  }
  // Tag demo user on Luka's Kazbegi post
  await prisma.postTag.create({ data: { postId: posts[11].id, userId: me.id } });

  // Memories for demo user ("on this day" in past years)
  for (const years of [1, 2]) {
    const d = new Date(); d.setFullYear(d.getFullYear() - years);
    await prisma.post.create({ data: { userId: me.id, content: years === 1 ? "First day at the new job! 💼" : "Graduation day 🎓 Thank you mom & dad!", mediaUrls: [img(`memory${years}`)], mediaType: "image", createdAt: d, updatedAt: d } });
  }

  // Reels / Watch
  const reels = ["ForBiggerBlazes", "ForBiggerEscapes", "ForBiggerFun", "ForBiggerJoyrides", "ForBiggerMeltdowns"];
  const reelCaptions = ["When the weekend finally hits 🔥", "Escape mode: ON 🌊", "Fun times with friends 😆", "Road trip vibes 🚗", "Monday mood 😅"];
  for (const [i, r] of reels.entries()) {
    await prisma.post.create({ data: { userId: users[(i + 1) % 10].id, content: reelCaptions[i], mediaUrls: [`${VIDEO}${r}.mp4`], mediaType: "video", createdAt: ago(8 + i * 5), updatedAt: ago(8 + i * 5) } });
  }

  console.log("👍 Reactions & comments…");
  const types = ["LIKE", "LIKE", "LIKE", "LOVE", "LOVE", "HAHA", "WOW", "SAD"];
  for (const p of posts) {
    const n = 2 + Math.floor(Math.random() * 7);
    const reactors = [...users].sort(() => Math.random() - 0.5).slice(0, n);
    for (const u of reactors) await prisma.like.create({ data: { userId: u.id, postId: p.id, reactionType: pick(types) } });
  }
  const commentsPool = ["Amazing! 😍", "Congrats!! 🎉", "So beautiful", "Totally agree 💯", "Where is this?", "Can't wait!", "Love this ❤️", "Count me in!", "Wow 🔥", "Great work!"];
  for (const p of posts.slice(0, 14)) {
    const commenters = users.filter((u) => u.id !== p.userId).sort(() => Math.random() - 0.5).slice(0, 2);
    for (const c of commenters) {
      const cm = await prisma.comment.create({ data: { postId: p.id, userId: c.id, content: pick(commentsPool), createdAt: new Date(p.createdAt.getTime() + 600_000) } });
      if (Math.random() > 0.4) {
        await prisma.comment.create({ data: { postId: p.id, userId: p.userId, parentId: cm.id, content: "Thank you! 🙏", createdAt: new Date(p.createdAt.getTime() + 1200_000) } });
        await prisma.like.create({ data: { userId: p.userId, commentId: cm.id } });
      }
    }
  }
  await prisma.savedPost.create({ data: { userId: me.id, postId: posts[2].id } });
  await prisma.savedPost.create({ data: { userId: me.id, postId: posts[11].id } });

  console.log("📖 Stories…");
  // Stories expire 24h after creation like real ones — re-run the seed to refresh them.
  const storyAuthors = [nino, luka, mariam, ana, saba, tamar, levan, davit];
  const storyTexts = ["Good morning ☀️", "Sea vibes 🌊", "Harvest day 🍇", "Morning run done ✅", "Fresh from the oven 🔥", "Rehearsal 🎹", "Office day 💼", ""];
  for (const [i, u] of storyAuthors.entries()) {
    await prisma.story.create({
      data: {
        userId: u.id, mediaUrl: i === 7 ? null : img(`story-${i}`, 720, 1280), text: storyTexts[i] || "Back to coding 👨‍💻",
        filter: ["none", "warm", "vivid", "none", "warm", "grayscale", "cool", "none"][i], bgColor: "#8B5CF6",
        createdAt: ago(i + 1), expiresAt: new Date(ago(i + 1).getTime() + 24 * 3600_000),
      },
    });
  }

  console.log("💬 Conversations…");
  const convo = async (a: typeof me, b: typeof me, msgs: [typeof me, string][]) => {
    const c = await prisma.conversation.create({ data: { participants: { create: [{ userId: a.id }, { userId: b.id, lastReadAt: new Date() }] } } });
    for (const [i, [s, t]] of msgs.entries())
      // everything is read except the last message if somebody else sent it
      await prisma.message.create({ data: { conversationId: c.id, senderId: s.id, content: t, createdAt: ago((msgs.length - i) * 0.2), isRead: i < msgs.length - 1 || s.id === a.id } });
    await prisma.conversation.update({ where: { id: c.id }, data: { updatedAt: new Date() } });
    await prisma.conversationParticipant.update({ where: { conversationId_userId: { conversationId: c.id, userId: a.id } }, data: { lastReadAt: ago(1) } });
  };
  await convo(me, nino, [[nino, "Hey Giorgi! Did you see the new designs?"], [me, "Yes! They look great 🔥"], [nino, "Thanks! Let's discuss tomorrow at 11?"]]);
  await convo(me, luka, [[me, "Those Kazbegi photos are insane"], [luka, "Haha thanks man, we should go together next time 🏔️"]]);
  await convo(me, saba, [[saba, "Table for 4 on Saturday is booked 🍽️"]]);
  const group = await prisma.conversation.create({
    data: { isGroup: true, name: "Weekend Hiking 🏔️", participants: { create: [me, luka, ana, davit].map((u) => ({ userId: u.id })) } },
  });
  for (const [s, t] of [[luka, "Who's in for Saturday?"], [ana, "Me! 🙋‍♀️"], [davit, "I'll bring snacks"]] as const)
    await prisma.message.create({ data: { conversationId: group.id, senderId: s.id, content: t } });
  const g2 = await prisma.conversation.create({
    data: { isGroup: true, name: "Dev Team 💻", participants: { create: [me, nino, davit, mariam].map((u) => ({ userId: u.id })) } },
  });
  await prisma.message.create({ data: { conversationId: g2.id, senderId: mariam.id, content: "Standup moved to 10:30" } });

  console.log("🔔 Notifications…");
  const notes = [
    { actor: nino, type: "reaction", postId: posts[6].id, text: "reacted ❤️ to your post", h: 0.5 },
    { actor: luka, type: "comment", postId: posts[12].id, text: "commented on your post: \"Amazing! 😍\"", h: 1 },
    { actor: tamar, type: "friend_request", link: `/profile/${tamar.id}`, text: "sent you a friend request", h: 2 },
    { actor: luka, type: "tag", postId: posts[11].id, text: "tagged you in a post", h: 3 },
    { actor: elene, type: "friend_request", link: `/profile/${elene.id}`, text: "sent you a friend request", h: 5 },
    { actor: mariam, type: "reaction", postId: posts[12].id, text: "reacted 👍 to your post", h: 8, isRead: true },
    { actor: tamar, type: "follow", link: `/profile/${tamar.id}`, text: "started following you", h: 20, isRead: true },
  ];
  for (const n of notes)
    await prisma.notification.create({
      data: { userId: me.id, actorId: n.actor.id, type: n.type, postId: n.postId, link: n.link ?? (n.postId ? `/post/${n.postId}` : null), text: n.text, isRead: n.isRead ?? false, createdAt: ago(n.h) },
    });

  console.log("🛒 Marketplace…");
  const listings = [
    { title: "iPhone 15 Pro 256GB", price: 950, category: "Electronics", condition: "Used - Like New", seller: davit, loc: "Kutaisi" },
    { title: "Mountain Bike Trek Marlin 7", price: 600, category: "Sports", condition: "Used - Good", seller: luka, loc: "Batumi" },
    { title: "Vintage Wooden Desk", price: 180, category: "Home & Garden", condition: "Used - Good", seller: elene, loc: "Rustavi" },
    { title: "Toyota Prius 2016", price: 11500, category: "Vehicles", condition: "Used - Good", seller: levan, loc: "Tbilisi" },
    { title: "Sony A7 III + 28-70mm", price: 1300, category: "Electronics", condition: "Used - Like New", seller: luka, loc: "Batumi" },
    { title: "2BR Apartment in Vake — Rent", price: 900, category: "Property", condition: "New", seller: mariam, loc: "Tbilisi, Vake" },
    { title: "Yamaha Digital Piano P-125", price: 450, category: "Hobbies", condition: "Used - Good", seller: tamar, loc: "Batumi" },
    { title: "Board Games Bundle (5 games)", price: 70, category: "Toys & Games", condition: "Used - Fair", seller: nino, loc: "Tbilisi" },
  ];
  for (const [i, l] of listings.entries())
    await prisma.listing.create({
      data: { title: l.title, price: l.price, category: l.category, condition: l.condition, location: l.loc, sellerId: l.seller.id, description: `${l.title} in great condition. Message me for details!`, mediaUrls: [img(`listing-${i}a`, 800, 800), img(`listing-${i}b`, 800, 800)], createdAt: ago(i * 7) },
    });

  console.log("📄 Pages…");
  const pages = [
    { name: "Supra House Restaurant", category: "Restaurant", owner: saba, desc: "Traditional Georgian cuisine with a modern twist." },
    { name: "TechHub Georgia", category: "Business", owner: me, desc: "Tech news, events and jobs from Georgia." },
    { name: "Tamar Abashidze Music", category: "Artist", owner: tamar, desc: "Official page — jazz pianist & composer." },
    { name: "Visit Svaneti", category: "Community", owner: luka, desc: "Travel guides, photos and tips for Svaneti." },
  ];
  for (const [i, p] of pages.entries()) {
    const page = await prisma.page.create({
      data: { name: p.name, category: p.category, description: p.desc, ownerId: p.owner.id, avatarUrl: img(`page-av-${i}`, 300, 300), coverUrl: img(`page-cover-${i}`, 1600, 600) },
    });
    for (const u of users.slice(0, 4 + i)) if (u.id !== p.owner.id) await prisma.pageFollow.create({ data: { pageId: page.id, userId: u.id, liked: Math.random() > 0.3 } });
    await prisma.post.create({ data: { userId: p.owner.id, pageId: page.id, content: `Welcome to ${p.name}! Follow us for updates ✨`, mediaUrls: [img(`page-post-${i}`)], mediaType: "image", createdAt: ago(30 + i * 10), updatedAt: ago(30 + i * 10) } });
  }

  console.log("📅 Events…");
  const events = [
    { title: "DevFest Tbilisi 2026", loc: "Tbilisi Expo Center", days: 12, host: me },
    { title: "Jazz Night with Tamar", loc: "Jazz Club Batumi", days: 3, host: tamar },
    { title: "Kazbegi Group Hike", loc: "Stepantsminda", days: 7, host: luka },
    { title: "Startup Pitch Night", loc: "Fabrika, Tbilisi", days: 20, host: levan },
  ];
  for (const [i, e] of events.entries()) {
    const ev = await prisma.event.create({
      data: { title: e.title, location: e.loc, hostId: e.host.id, startsAt: new Date(Date.now() + e.days * 86400_000 + 19 * 3600_000), coverUrl: img(`event-${i}`, 1200, 500), description: `Join us for ${e.title}! Bring your friends.` },
    });
    for (const u of users.slice(1, 6)) await prisma.eventResponse.create({ data: { eventId: ev.id, userId: u.id, status: Math.random() > 0.5 ? "going" : "interested" } });
  }

  console.log("🛡️  Admin + sample reports…");
  const admin = await prisma.user.create({
    data: {
      firstName: "Site", lastName: "Admin", email: "admin@socialhub.com", passwordHash, isAdmin: true,
      onboarded: true, avatarUrl: avatar(70), bio: "Moderation team", lastActiveAt: new Date(),
    },
  });
  const somePosts = await prisma.post.findMany({ take: 3, orderBy: { createdAt: "desc" }, where: { groupId: null } });
  const reasons = ["Spam", "Harassment", "False information"];
  for (const [i, p] of somePosts.entries()) {
    await prisma.report.create({ data: { userId: users[(i + 5) % users.length].id, postId: p.id, reason: reasons[i], postExcerpt: p.content.slice(0, 200) } });
  }
  void admin;

  console.log("✅ Seed complete. Login: demo@socialhub.com / password123 · Admin: admin@socialhub.com / password123");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
