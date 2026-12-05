(function () {
  'use strict';

  const translations = {
    'Skip to main content': 'মূল কনটেন্টে যান',
    'Main navigation': 'প্রধান নেভিগেশন',
    'UNITY AID home': 'UNITY AID হোম',
    'Toggle navigation': 'নেভিগেশন খুলুন বা বন্ধ করুন',
    'YOUR COMMUNITY': 'আপনার কমিউনিটি',
    'YOUR ACCOUNT': 'আপনার অ্যাকাউন্ট',
    'Footer navigation': 'ফুটার নেভিগেশন',
    'Neighbors helping neighbors, one act of kindness at a time.': 'প্রতিবেশীর পাশে প্রতিবেশী—একটি ভালো কাজ করে।',
    'Explore': 'অন্বেষণ করুন',
    'Home': 'হোম',
    'Community': 'কমিউনিটি',
    'Account': 'অ্যাকাউন্ট',
    '© UNITY AID. Stronger communities start together.': '© UNITY AID। একতায় গড়ি শক্তিশালী কমিউনিটি।',
    'Developed by': 'ডেভেলপ করেছেন',
    'Project source': 'প্রকল্পের সোর্স কোড',
    'Version 1.0.0': 'সংস্করণ ১.০.০',
    'Back to top': 'উপরে ফিরে যান',
    'For immediate danger, contact your local emergency services.': 'তাৎক্ষণিক বিপদে স্থানীয় জরুরি সেবায় যোগাযোগ করুন।',
    'Overview': 'সারসংক্ষেপ',
    'Ask for help': 'সহায়তা চান',
    'Give help': 'সহায়তা করুন',
    'Community tasks': 'কমিউনিটি কার্যক্রম',
    'Local resources': 'স্থানীয় সহায়তা',
    'My activity': 'আমার কার্যক্রম',
    'Messages': 'বার্তা',
    'Settings': 'সেটিংস',
    'Admin workspace': 'অ্যাডমিন কর্মক্ষেত্র',
    'Good things start nearby.': 'ভালো কাজ শুরু হোক কাছ থেকেই।',
    'Small acts make a stronger community.': 'ছোট ছোট উদ্যোগেই গড়ে ওঠে শক্তিশালী কমিউনিটি।',
    'Find a way to help': 'সহায়তার উপায় খুঁজুন',
    'Community, together.': 'একসাথে, কমিউনিটির পাশে।',
    'OVERVIEW': 'সংক্ষিপ্ত বিবরণ',
    'Notifications': 'বিজ্ঞপ্তি',
    'Mark all as read': 'সব পড়া হয়েছে হিসেবে চিহ্নিত করুন',
    'No notifications yet.': 'এখনও কোনো বিজ্ঞপ্তি নেই।',
    'Sign in': 'সাইন ইন',
    'Sign out': 'সাইন আউট',
    'YOUR NEIGHBORHOOD, CONNECTED': 'আপনার প্রতিবেশী, একসাথে',
    'Good things happen when': 'ভালো কিছু ঘটে যখন',
    'we show up.': 'আমরা পাশে দাঁড়াই।',
    'Ask for a hand, offer what you can, or find a local cause worth showing up for.': 'সহায়তা চান, আপনার সামর্থ্য অনুযায়ী সাহায্য করুন, অথবা এলাকার কোনো ভালো উদ্যোগে যুক্ত হন।',
    'Real help starts with people nearby.': 'প্রকৃত সহায়তা শুরু হয় কাছের মানুষদের দিয়ে।',
    'Ask for support': 'সহায়তার জন্য আবেদন করুন',
    'Offer a hand': 'সহায়তার হাত বাড়ান',
    'A local network built around': 'এলাকার মানুষদের নিয়ে গড়া একটি নেটওয়ার্ক',
    'showing up for each other': 'একে অপরের পাশে দাঁড়ানো',
    'COMMUNITY PULSE': 'কমিউনিটির হালচিত্র',
    'CONNECTING': 'সংযোগ হচ্ছে',
    'Open requests': 'চলমান অনুরোধ',
    'Volunteers on map': 'মানচিত্রে স্বেচ্ছাসেবক',
    'Mapped resources': 'মানচিত্রে সহায়তা কেন্দ্র',
    'Open community jobs': 'কমিউনিটির চলমান কাজ',
    'Small acts. Real people. Right where you live.': 'ছোট উদ্যোগ। বাস্তব মানুষ। আপনার এলাকাতেই।',
    'THE NEIGHBORHOOD BOARD': 'এলাকার কমিউনিটি বোর্ড',
    'Real requests and community jobs, all in one place.': 'বাস্তব সহায়তার অনুরোধ ও কমিউনিটির কাজ—সব এক জায়গায়।',
    'Everything': 'সবকিছু',
    'Help requests': 'সহায়তা চাওয়ার পোস্ট',
    'Community jobs': 'কমিউনিটির কাজ',
    'Urgent': 'জরুরি',
    'Within 10 km': '১০ কিমির মধ্যে',
    'For my skills': 'আমার দক্ষতা অনুযায়ী',
    'Filter community posts': 'কমিউনিটির পোস্ট ফিল্টার করুন',
    'Bookmark a post to keep it on this device.': 'পোস্ট সংরক্ষণ করলে এটি এই ডিভাইসেই থাকবে।',
    'Sort community opportunities': 'কমিউনিটির সুযোগ সাজান',
    'Recommended': 'প্রস্তাবিত',
    'Most urgent': 'সবচেয়ে জরুরি',
    'Recently posted': 'সম্প্রতি পোস্ট করা',
    'Loading what your community needs…': 'আপনার কমিউনিটির প্রয়োজনীয়তা লোড হচ্ছে…',
    'Finding ways to help…': 'সহায়তার উপায় খোঁজা হচ্ছে…',
    'Show more opportunities': 'আরও সুযোগ দেখুন',
    'A MORE PERSONAL WAY TO HELP': 'আরও ব্যক্তিগতভাবে সহায়তার উপায়',
    'Your skills have a place here.': 'আপনার দক্ষতারও এখানে মূল্য আছে।',
    'Add your skills to your profile and we’ll highlight community posts that could use them.': 'আপনার প্রোফাইলে দক্ষতা যোগ করুন; সেগুলোর উপযোগী কমিউনিটির পোস্ট আমরা দেখাব।',
    'Skills used for matching': 'ম্যাচ করার জন্য ব্যবহৃত দক্ষতা',
    'Set up my skills': 'আমার দক্ষতা যোগ করুন',
    'A little help goes a long way.': 'একটু সহায়তাও অনেক দূর এগিয়ে দেয়।',
    'Your neighborhood at a glance': 'আপনার এলাকার এক নজরের চিত্র',
    'Search community posts': 'কমিউনিটির পোস্ট খুঁজুন',
    'Search by need or place': 'প্রয়োজন বা এলাকা দিয়ে খুঁজুন',
    'Submit a Request': 'সহায়তার অনুরোধ পাঠান',
    'Post a request': 'অনুরোধ পোস্ট করুন',
    'All requests': 'সব অনুরোধ',
    'Saved': 'সংরক্ষিত',
    'Sort by': 'সাজান',
    'Clear filters': 'ফিল্টার মুছুন',
    'Load more': 'আরও দেখুন',
    'Emergency Form': 'জরুরি ফর্ম',
    'Request Help': 'সহায়তার অনুরোধ',
    'Share your situation with as many details as possible, so the right responders can reach you quickly.': 'আপনার পরিস্থিতি বিস্তারিতভাবে জানান, যাতে উপযুক্ত সহায়তাকারীরা দ্রুত আপনার কাছে পৌঁছাতে পারেন।',
    'What kind of support is needed?': 'কী ধরনের সহায়তা প্রয়োজন?',
    'Choose a need': 'প্রয়োজনের ধরন বেছে নিন',
    'How soon is help needed?': 'কত দ্রুত সহায়তা প্রয়োজন?',
    'Choose timing': 'সময় বেছে নিন',
    'Immediate danger': 'তাৎক্ষণিক বিপদ',
    'As soon as possible': 'যত দ্রুত সম্ভব',
    'Today': 'আজ',
    'Flexible / not urgent': 'সময়সাপেক্ষ / জরুরি নয়',
    'Building Collapse': 'ভবন ধস',
    'Fire': 'আগুন',
    'Flood': 'বন্যা',
    'Medical Emergency': 'জরুরি চিকিৎসা',
    'Road Accident': 'সড়ক দুর্ঘটনা',
    'Food or essentials': 'খাবার বা নিত্যপ্রয়োজনীয় সামগ্রী',
    'Transport or errands': 'যাতায়াত বা জরুরি কাজ',
    'Community support': 'কমিউনিটির সহায়তা',
    'Other': 'অন্যান্য',
    'Immediate danger?': 'তাৎক্ষণিক বিপদ?',
    'Call your local emergency services now. UNITY AID is a community coordination tool and cannot dispatch emergency responders.': 'এখনই স্থানীয় জরুরি সেবায় যোগাযোগ করুন। UNITY AID কমিউনিটির সমন্বয়ের একটি মাধ্যম; এটি জরুরি সেবাকর্মী পাঠাতে পারে না।',
    'Location': 'অবস্থান',
    'Your full location (shared only after a helper is assigned)': 'আপনার সম্পূর্ণ ঠিকানা (সহায়তাকারী নির্ধারিত হলেই কেবল শেয়ার হবে)',
    'Your exact location is private until a helper is assigned. Public posts show only approximate distance; do not include an address or phone number in your description.': 'সহায়তাকারী নির্ধারিত না হওয়া পর্যন্ত আপনার সঠিক অবস্থান গোপন থাকবে। পাবলিক পোস্টে শুধু আনুমানিক দূরত্ব দেখানো হয়; বর্ণনায় ঠিকানা বা ফোন নম্বর দেবেন না।',
    'Describe Your Situation': 'আপনার পরিস্থিতি বর্ণনা করুন',
    'Explain what happened, how many people are affected, and what help is needed. Avoid personal contact details.': 'কী ঘটেছে, কতজন ক্ষতিগ্রস্ত হয়েছেন এবং কী ধরনের সহায়তা দরকার তা জানান। ব্যক্তিগত যোগাযোগের তথ্য দেবেন না।',
    'Number of People Affected': 'ক্ষতিগ্রস্ত মানুষের সংখ্যা',
    'Contact Number': 'যোগাযোগের নম্বর',
    'A number your helper can reach you on': 'যে নম্বরে সহায়তাকারী আপনার সঙ্গে যোগাযোগ করতে পারবেন',
    'Share this number only with the volunteer assigned to my request': 'এই নম্বরটি শুধু আমার অনুরোধে নিয়োজিত স্বেচ্ছাসেবকের সঙ্গে শেয়ার করুন',
    'Attachments (Photos, Documents)': 'সংযুক্তি (ছবি, নথি)',
    "Never share passwords, verification codes, banking details, or information you don't need to coordinate help.": 'সহায়তার সমন্বয়ে প্রয়োজন নেই—এমন পাসওয়ার্ড, যাচাইকরণ কোড, ব্যাংকিং তথ্য বা ব্যক্তিগত তথ্য কখনো শেয়ার করবেন না।',
    'Submit Emergency Request': 'জরুরি সহায়তার অনুরোধ পাঠান',
    'Your request, with you in control': 'আপনার অনুরোধ—নিয়ন্ত্রণ আপনার হাতে',
    'Your request appears on the community board without your name or exact map pin.': 'আপনার নাম বা সঠিক অবস্থান ছাড়াই অনুরোধটি কমিউনিটি বোর্ডে দেখা যাবে।',
    'An approved volunteer can accept it; only then can they see your exact location.': 'অনুমোদিত স্বেচ্ছাসেবক অনুরোধটি গ্রহণ করলে তবেই তিনি আপনার সঠিক অবস্থান দেখতে পারবেন।',
    'You can message your assigned helper and follow each status update.': 'নির্ধারিত সহায়তাকারীকে বার্তা পাঠাতে এবং প্রতিটি আপডেট দেখতে পারবেন।',
    'You confirm when the request is resolved. You can cancel while it is still open.': 'সমাধান হলে আপনি নিশ্চিত করবেন। অনুরোধটি খোলা থাকা অবস্থায় বাতিল করতে পারবেন।',
    'Need immediate help?': 'তাৎক্ষণিক সহায়তা দরকার?',
    'If someone is in immediate danger, call local emergency services first (999 in Bangladesh).': 'কেউ তাৎক্ষণিক বিপদে থাকলে আগে স্থানীয় জরুরি সেবায় কল করুন (বাংলাদেশে ৯৯৯)।',
    'View Emergency Contacts': 'জরুরি যোগাযোগের নম্বর দেখুন',
    'Your request updates': 'আপনার অনুরোধের আপডেট',
    'Offer Help': 'সহায়তা দিন',
    'Volunteers & Donors': 'স্বেচ্ছাসেবক ও দাতা',
    'Register as a volunteer, NGO, or donor and start making a structured, trackable impact.': 'স্বেচ্ছাসেবক, এনজিও বা দাতা হিসেবে নিবন্ধন করুন এবং পরিকল্পিতভাবে সহায়তায় অবদান রাখুন।',
    'I am a...': 'আমি একজন...',
    'Select': 'বেছে নিন',
    'Full Name / Organization Name': 'পুরো নাম / প্রতিষ্ঠানের নাম',
    'Your full name or organization': 'আপনার পুরো নাম বা প্রতিষ্ঠানের নাম',
    'Primary Location': 'প্রধান অবস্থান',
    'City / area (e.g., Dhaka)': 'শহর / এলাকা (যেমন, ঢাকা)',
    'Skills / Resources': 'দক্ষতা / সম্পদ',
    'Availability': 'কখন উপলভ্য',
    'Register as a Helper': 'সহায়তাকারী হিসেবে নিবন্ধন করুন',
    'Your follow-through': 'আপনার সহায়তার অগ্রগতি',
    'My commitments': 'আমার অঙ্গীকার',
    'Why Register Through UNITY AID?': 'UNITY AID-এ কেন নিবন্ধন করবেন?',
    'Get matched to relevant, verified cases.': 'প্রাসঙ্গিক ও যাচাইকৃত অনুরোধের সঙ্গে যুক্ত হন।',
    'Avoid duplication of efforts in crowded crises.': 'জরুরি পরিস্থিতিতে একই কাজের পুনরাবৃত্তি এড়ান।',
    'Receive recognition and volunteering history.': 'স্বীকৃতি ও স্বেচ্ছাসেবার ইতিহাস সংরক্ষণ করুন।',
    'Coordinate with NGOs and authorities efficiently.': 'এনজিও ও কর্তৃপক্ষের সঙ্গে দক্ষভাবে সমন্বয় করুন।',
    'Requests That Need Help': 'যেসব অনুরোধে সহায়তা প্রয়োজন',
    'Learn about NGO onboarding': 'এনজিও যুক্ত হওয়ার প্রক্রিয়া জানুন',
    'Community Jobs & Missions': 'কমিউনিটির কাজ ও উদ্যোগ',
    'Live Tasks': 'চলমান কাজ',
    'Tasks available for volunteers, NGOs, and community members based on real local needs.': 'স্থানীয় বাস্তব প্রয়োজন অনুযায়ী স্বেচ্ছাসেবক, এনজিও ও কমিউনিটির সদস্যদের জন্য কাজ।',
    'Post a Job / Mission': 'কাজ / উদ্যোগ পোস্ট করুন',
    'Open Missions': 'চলমান উদ্যোগ',
    '0 open': '০টি খোলা',
    'Filters': 'ফিল্টার',
    'Category / Type': 'বিভাগ / ধরন',
    'Any': 'যেকোনো',
    'Medical / Health': 'চিকিৎসা / স্বাস্থ্য',
    'Logistics / Delivery': 'সরবরাহ / পৌঁছে দেওয়া',
    'Shelter / Housing': 'আশ্রয় / বাসস্থান',
    'Food & Supplies': 'খাবার ও সরঞ্জাম',
    'Education / Awareness': 'শিক্ষা / সচেতনতা',
    'Status': 'অবস্থা',
    'Open only': 'শুধু খোলা',
    'Assigned': 'নির্ধারিত',
    'Awaiting Confirmation': 'নিশ্চিতকরণের অপেক্ষায়',
    'Completed': 'সম্পন্ন',
    'Cancelled': 'বাতিল হয়েছে',
    'Location contains': 'অবস্থানে থাকবে',
    'e.g., Mirpur, Dhaka': 'যেমন, মিরপুর, ঢাকা',
    'Apply Filter': 'ফিল্টার প্রয়োগ করুন',
    'Clear Filter': 'ফিল্টারগুলো মুছুন',
    'Create New Community Job': 'কমিউনিটির নতুন কাজ তৈরি করুন',
    'Job Title': 'কাজের শিরোনাম',
    'e.g., Deliver medicines to elderly resident': 'যেমন, বয়স্ক বাসিন্দার কাছে ওষুধ পৌঁছে দিন',
    'Category': 'বিভাগ',
    'Exact location (shown to the matched helper)': 'সঠিক অবস্থান (ম্যাচ হওয়া সহায়তাকারী দেখতে পাবেন)',
    'Description': 'বর্ণনা',
    'Describe what needs to be done, time window, and any requirements.': 'কী করতে হবে, কখন করতে হবে এবং কী কী প্রয়োজন তা জানান।',
    'Public posts show approximate distance; share exact directions and contact details only in task chat.': 'পাবলিক পোস্টে আনুমানিক দূরত্ব দেখানো হয়; সঠিক দিকনির্দেশনা ও যোগাযোগের তথ্য শুধু কাজের চ্যাটে দিন।',
    'Time commitment': 'সময় দেওয়ার প্রতিশ্রুতি',
    'e.g., One hour, Saturday morning': 'যেমন, এক ঘণ্টা, শনিবার সকালে',
    'Reward / Value (optional)': 'পুরস্কার / মূল্য (ঐচ্ছিক)',
    'e.g., 0 for voluntary': 'যেমন, স্বেচ্ছাসেবামূলক হলে ০',
    'This can represent a stipend amount or points; leave 0 for fully voluntary tasks.': 'এটি ভাতা বা পয়েন্ট বোঝাতে পারে; সম্পূর্ণ স্বেচ্ছাসেবামূলক কাজ হলে ০ রাখুন।',
    'Do not include personal passwords, OTPs, or sensitive banking information in jobs.': 'কাজের পোস্টে ব্যক্তিগত পাসওয়ার্ড, ওটিপি বা সংবেদনশীল ব্যাংকিং তথ্য দেবেন না।',
    'Post Job': 'কাজ পোস্ট করুন',
    'Emergency Knowledge': 'জরুরি তথ্য',
    'Emergency & Community Resources': 'জরুরি ও কমিউনিটি সহায়তা',
    'Search resources by name, address, or type...': 'নাম, ঠিকানা বা ধরন দিয়ে সহায়তা খুঁজুন...',
    'All Resource Types': 'সব ধরনের সহায়তা',
    'Search': 'খুঁজুন',
    'Hospital': 'হাসপাতাল',
    'Shelter': 'আশ্রয়কেন্দ্র',
    'Food / Supplies': 'খাবার / সরঞ্জাম',
    'Police / Law': 'পুলিশ / আইনশৃঙ্খলা',
    'Fire Service': 'ফায়ার সার্ভিস',
    'Ambulance': 'অ্যাম্বুলেন্স',
    'RAB / Security': 'র‍্যাব / নিরাপত্তা',
    'Police / 999': 'পুলিশ / ৯৯৯',
    'Law enforcement and national emergency line.': 'আইনশৃঙ্খলা রক্ষা ও জাতীয় জরুরি নম্বর।',
    'Fire Service / 101': 'ফায়ার সার্ভিস / ১০১',
    'Firefighting, rescue, and accident response.': 'অগ্নিনির্বাপণ, উদ্ধার ও দুর্ঘটনায় সাড়া দেওয়া।',
    'Ambulance / 102': 'অ্যাম্বুলেন্স / ১০২',
    'Emergency medical transport and services.': 'জরুরি চিকিৎসা পরিবহন ও সেবা।',
    'RAB / 104': 'র‍্যাব / ১০৪',
    'Rapid Action Battalion for critical security.': 'গুরুতর নিরাপত্তা পরিস্থিতিতে র‍্যাপিড অ্যাকশন ব্যাটালিয়ন।',
    'Dial Now': 'এখনই কল করুন',
    'Nearby Stations': 'কাছের স্টেশন',
    'Nearby Hospitals': 'কাছের হাসপাতাল',
    'View Locations': 'অবস্থান দেখুন',
    'Available Resources': 'উপলভ্য সহায়তা',
    'Refresh': 'রিফ্রেশ',
    'Show on Map': 'মানচিত্রে দেখুন',
    'Your Space': 'আপনার পরিসর',
    'Profile & Activity': 'প্রোফাইল ও কার্যক্রম',
    'Edit Profile': 'প্রোফাইল সম্পাদনা',
    'Recent Activity': 'সাম্প্রতিক কার্যক্রম',
    'Latest requests, jobs and system updates linked to your account.': 'আপনার অ্যাকাউন্টের সঙ্গে যুক্ত সাম্প্রতিক অনুরোধ, কাজ ও সিস্টেম আপডেট।',
    'Edit Profile': 'প্রোফাইল সম্পাদনা',
    'Full Name': 'পুরো নাম',
    'Your name': 'আপনার নাম',
    'Phone': 'ফোন',
    'Phone number': 'ফোন নম্বর',
    'Profile Picture': 'প্রোফাইল ছবি',
    'JPG, PNG, WEBP, or GIF; maximum 8 MB.': 'JPG, PNG, WEBP বা GIF; সর্বোচ্চ ৮ এমবি।',
    'New picture preview': 'নতুন ছবির প্রিভিউ',
    'Please enter your name.': 'আপনার নাম লিখুন।',
    'Saving your profile…': 'আপনার প্রোফাইল সংরক্ষণ হচ্ছে…',
    'Your profile has been updated.': 'আপনার প্রোফাইল আপডেট হয়েছে।',
    'Could not save your profile. Please try again.': 'প্রোফাইল সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।',
    'Profile updated': 'প্রোফাইল আপডেট হয়েছে',
    'Your profile changes have been saved.': 'আপনার প্রোফাইলের পরিবর্তনগুলো সংরক্ষণ করা হয়েছে।',
    'Preferences': 'পছন্দসমূহ',
    'Control how UNITY AID uses your location, notifications, and appearance – and send quick feedback to the team.': 'UNITY AID-এ আপনার অবস্থান, বিজ্ঞপ্তি ও চেহারার সেটিংস নিয়ন্ত্রণ করুন এবং দলকে মতামত জানান।',
    'Account': 'অ্যাকাউন্ট',
    'Signed in as': 'সাইন ইন করেছেন',
    'Guest': 'অতিথি',
    'Not signed in': 'সাইন ইন করা নেই',
    'Privacy & Location': 'গোপনীয়তা ও অবস্থান',
    'Show my approximate location on the public map': 'পাবলিক মানচিত্রে আমার আনুমানিক অবস্থান দেখান',
    'When enabled, volunteers can see an approximate pin near your area (never your exact address).': 'চালু থাকলে স্বেচ্ছাসেবকেরা আপনার এলাকার কাছাকাছি একটি আনুমানিক অবস্থান দেখতে পাবেন (সঠিক ঠিকানা নয়)।',
    'Email notifications for new requests and updates': 'নতুন অনুরোধ ও আপডেটের জন্য ইমেইল বিজ্ঞপ্তি',
    'In-app notifications (bell icon)': 'অ্যাপের ভেতরে বিজ্ঞপ্তি (ঘণ্টার আইকন)',
    'Email alerts are not available yet. We’ll only show updates inside the app.': 'ইমেইল বিজ্ঞপ্তি এখনও চালু হয়নি। আপডেট শুধু অ্যাপের ভেতরে দেখানো হবে।',
    'Nearby matching': 'কাছাকাছি সহায়তা খোঁজা',
    'Save your device location privately to see approximate distances to opportunities. Your exact coordinates are never shown to the public.': 'সুযোগের আনুমানিক দূরত্ব দেখতে আপনার ডিভাইসের অবস্থান ব্যক্তিগতভাবে সংরক্ষণ করুন। আপনার সঠিক স্থানাঙ্ক কখনো পাবলিক করা হয় না।',
    'Save my current location': 'আমার বর্তমান অবস্থান সংরক্ষণ করুন',
    'Remove saved location': 'সংরক্ষিত অবস্থান মুছুন',
    'People you’ve blocked': 'আপনার ব্লক করা ব্যক্তিরা',
    'Blocked people can’t start new chats with you or appear in your nearby list.': 'ব্লক করা ব্যক্তিরা আপনার সঙ্গে নতুন চ্যাট শুরু করতে বা কাছাকাছি তালিকায় আসতে পারবেন না।',
    'Load your blocked people from settings.': 'সেটিংস থেকে আপনার ব্লক করা ব্যক্তিদের তালিকা দেখুন।',
    'Appearance': 'চেহারা',
    'Theme': 'থিম',
    'Match system': 'ডিভাইসের থিম অনুসরণ করুন',
    'Dark': 'ডার্ক',
    'Light': 'লাইট',
    'Theme preference is stored in this browser only.': 'থিমের পছন্দ শুধু এই ব্রাউজারেই সংরক্ষিত হয়।',
    'Report a safety concern': 'নিরাপত্তা-সংক্রান্ত সমস্যা জানান',
    'Close': 'বন্ধ করুন',
    'Reports are sent to the moderation team. If anyone is in immediate danger, contact local emergency services.': 'রিপোর্ট মডারেশন দলের কাছে পাঠানো হয়। কেউ তাৎক্ষণিক বিপদে থাকলে স্থানীয় জরুরি সেবায় যোগাযোগ করুন।',
    'What’s the concern?': 'সমস্যাটি কী?',
    'Choose a reason': 'কারণ বেছে নিন',
    'Unsafe or misleading request': 'অনিরাপদ বা বিভ্রান্তিকর অনুরোধ',
    'Harassment or abusive behavior': 'হয়রানি বা অপমানজনক আচরণ',
    'Possible scam or impersonation': 'সম্ভাব্য প্রতারণা বা ছদ্মবেশ',
    'Privacy concern': 'গোপনীয়তা-সংক্রান্ত সমস্যা',
    'Something else': 'অন্য কিছু',
    'Details': 'বিস্তারিত',
    '(optional)': '(ঐচ্ছিক)',
    'Share only the information needed for a review.': 'পর্যালোচনার জন্য প্রয়োজনীয় তথ্যটুকুই জানান।',
    'Cancel': 'বাতিল',
    'Send report': 'রিপোর্ট পাঠান',
    'Test notification': 'বিজ্ঞপ্তি পরীক্ষা করুন',
    'Save Settings': 'সেটিংস সংরক্ষণ করুন',
    'Feedback': 'মতামত',
    'Help us improve UNITY AID. Share your experience, issues, or suggestions.': 'UNITY AID উন্নত করতে সাহায্য করুন। আপনার অভিজ্ঞতা, সমস্যা বা পরামর্শ জানান।',
    'Name (optional)': 'নাম (ঐচ্ছিক)',
    'Email (optional)': 'ইমেইল (ঐচ্ছিক)',
    'Welcome back': 'আবার স্বাগতম',
    'Explore UNITY AID freely. Creating an account requires administrator approval; the pilot is limited to 50 active members.': 'স্বচ্ছন্দে UNITY AID ব্যবহার করুন। নতুন অ্যাকাউন্টের জন্য অ্যাডমিনের অনুমোদন প্রয়োজন; পরীক্ষামূলক পর্যায়ে সর্বোচ্চ ৫০ জন সক্রিয় সদস্য থাকতে পারবেন।',
    'How should we address you?': 'আপনাকে কী নামে সম্বোধন করব?',
    'Email': 'ইমেইল',
    'Password': 'পাসওয়ার্ড',
    'Your password': 'আপনার পাসওয়ার্ড',
    'Remember me': 'আমাকে মনে রাখুন',
    'Forgot password?': 'পাসওয়ার্ড ভুলে গেছেন?',
    'Log In': 'লগ ইন',
    'Create new account': 'নতুন অ্যাকাউন্ট তৈরি করুন',
    'Log in or register to coordinate requests, tasks, and impact.': 'অনুরোধ, কাজ ও সহায়তার সমন্বয় করতে লগ ইন করুন বা নিবন্ধন করুন।',
    'Role-based dashboards': 'ভূমিকা অনুযায়ী ড্যাশবোর্ড',
    'Secure communication': 'নিরাপদ যোগাযোগ',
    'Verified NGOs': 'যাচাইকৃত এনজিও',
    'Notification': 'নতুন বিজ্ঞপ্তি',
    'Just now': 'এইমাত্র',
    'Emergency Contacts': 'জরুরি যোগাযোগ',
    'YOUR COMMUNITY, ONE MESSAGE AWAY': 'আপনার কমিউনিটি, একটি বার্তাই দূরত্ব',
    'Conversations': 'কথোপকথনসমূহ',
    'Coordinate help privately with neighbors and volunteers.': 'প্রতিবেশী ও স্বেচ্ছাসেবকদের সঙ্গে ব্যক্তিগতভাবে সহায়তার সমন্বয় করুন।',
    'Private one-to-one messages': 'ব্যক্তিগত একান্ত বার্তা',
    'INBOX': 'ইনবক্স',
    'Your messages': 'আপনার বার্তা',
    'Find someone to message': 'বার্তা পাঠানোর জন্য কাউকে খুঁজুন',
    'Search conversations': 'কথোপকথন খুঁজুন',
    'Filter conversations': 'কথোপকথন ফিল্টার করুন',
    'All': 'সব',
    'Unread': 'অপঠিত',
    'Loading conversations…': 'কথোপকথন লোড হচ্ছে…',
    'AROUND YOU': 'আপনার আশেপাশে',
    'Nearby community': 'কাছাকাছি কমিউনিটি',
    'Refresh nearby people': 'কাছের মানুষদের তালিকা রিফ্রেশ করুন',
    'Finding community members nearby…': 'কাছাকাছি কমিউনিটির সদস্য খোঁজা হচ্ছে…',
    'Nearby people are based on your saved location.': 'কাছাকাছি মানুষের তালিকা আপনার সংরক্ষিত অবস্থানের ভিত্তিতে তৈরি।',
    'Message conversation': 'বার্তার কথোপকথন',
    'Choose a conversation': 'একটি কথোপকথন বেছে নিন',
    'Your private conversation will appear here.': 'আপনার ব্যক্তিগত কথোপকথন এখানে দেখা যাবে।',
    'Private': 'ব্যক্তিগত',
    'Private one-to-one conversation': 'ব্যক্তিগত একান্ত কথোপকথন',
    'Sign in required': 'সাইন ইন প্রয়োজন',
    'Sign in to start or continue a conversation.': 'কথোপকথন শুরু বা চালিয়ে যেতে সাইন ইন করুন।',
    'Conversation': 'কথোপকথন',
    'Sign in to message your community': 'কমিউনিটিকে বার্তা পাঠাতে সাইন ইন করুন',
    'Chat is available to signed-in members.': 'চ্যাট শুধু সাইন-ইন করা সদস্যদের জন্য উপলভ্য।',
    'Sign in to discover community members nearby.': 'কাছাকাছি কমিউনিটির সদস্যদের দেখতে সাইন ইন করুন।',
    'A little coordination goes a long way.': 'একটু সমন্বয়ও অনেক দূর এগিয়ে দেয়।',
    'Choose a conversation or connect with a nearby community member to get started.': 'শুরু করতে একটি কথোপকথন বেছে নিন অথবা কাছের কোনো কমিউনিটি সদস্যের সঙ্গে যোগাযোগ করুন।',
    'Find someone nearby': 'কাছাকাছি কাউকে খুঁজুন',
    'Add emoji': 'ইমোজি যোগ করুন',
    'Write a message…': 'বার্তা লিখুন…',
    'Write a message': 'বার্তা লিখুন',
    'Send': 'পাঠান',
    'Enter to send': 'পাঠাতে Enter চাপুন',
    'Shift + Enter for a new line': 'নতুন লাইনের জন্য Shift + Enter চাপুন',
    'Feedback has moved': 'মতামত দেওয়ার স্থান পরিবর্তন হয়েছে',
    'Feedback is now part of the Settings page. You can manage preferences and send feedback from one place.': 'মতামত এখন সেটিংস পাতার অংশ। এক জায়গা থেকেই পছন্দসমূহ পরিচালনা ও মতামত পাঠাতে পারবেন।',
    'Open Settings': 'সেটিংস খুলুন',
    'Your feedback': 'আপনার মতামত',
    'Email address for follow-up': 'যোগাযোগের জন্য ইমেইল ঠিকানা',
    'Describe your experience or suggestion': 'আপনার অভিজ্ঞতা বা পরামর্শ লিখুন',
    'Rating': 'রেটিং',
    'Excellent': 'চমৎকার',
    'Send Feedback': 'মতামত পাঠান',
    'Admin View': 'অ্যাডমিন দৃশ্য',
    'Emergency Operations Center': 'জরুরি কার্যক্রম কেন্দ্র',
    'Monitor incidents, volunteers, resources, and communication from one place.': 'এক জায়গা থেকে ঘটনা, স্বেচ্ছাসেবক, সহায়তা ও যোগাযোগ পর্যবেক্ষণ করুন।',
    'Open Cases': 'চলমান ঘটনা',
    '+0 since yesterday': 'গতকাল থেকে +০',
    'Active Volunteers': 'সক্রিয় স্বেচ্ছাসেবক',
    '+0 online': '+০ জন অনলাইনে',
    'Critical Alerts': 'জরুরি সতর্কতা',
    'Auto-escalated to authorities': 'স্বয়ংক্রিয়ভাবে কর্তৃপক্ষকে জানানো হয়েছে',
    'Resources Deployed': 'নিয়োজিত সহায়তা',
    'vehicles / teams / kits': 'যানবাহন / দল / কিট',
    'Incoming Requests': 'নতুন অনুরোধ',
    'Export': 'রপ্তানি',
    'Case ID': 'ঘটনা আইডি',
    'Type': 'ধরন',
    'Severity': 'জরুরিতা',
    'Assigned To': 'দায়িত্বে',
    'System Alerts': 'সিস্টেম সতর্কতা',
    'Pilot access applications': 'পরীক্ষামূলক প্রবেশের আবেদন',
    'Approve no more than 50 active members. Public visitors can browse without an account.': 'সর্বোচ্চ ৫০ জন সক্রিয় সদস্যকে অনুমোদন দিন। পাবলিক দর্শনার্থীরা অ্যাকাউন্ট ছাড়াই দেখতে পারবেন।',
    'Loading pilot applications…': 'পরীক্ষামূলক পর্যায়ের আবেদন লোড হচ্ছে…',
    'Safety reports': 'নিরাপত্তা রিপোর্ট',
    'Loading reports…': 'রিপোর্ট লোড হচ্ছে…',
    'Quick Analytics': 'দ্রুত বিশ্লেষণ',
    'Change Role': 'ভূমিকা পরিবর্তন করুন',
    'Select how you want to use UNITY AID. Your dashboard and available actions will adjust accordingly.': 'আপনি কীভাবে UNITY AID ব্যবহার করতে চান তা বেছে নিন। সে অনুযায়ী ড্যাশবোর্ড ও কাজের সুবিধা বদলাবে।',
    'Victim': 'সহায়তাপ্রার্থী',
    'Volunteer': 'স্বেচ্ছাসেবক',
    'NGO / Organization': 'এনজিও / প্রতিষ্ঠান',
    'Donor': 'দাতা',
    'Government / Admin': 'সরকার / অ্যাডমিন',
    'Apply Role': 'ভূমিকা প্রয়োগ করুন',
    'This is a sample toast message.': 'এটি একটি নমুনা বিজ্ঞপ্তি।',
    'No conversations yet.': 'এখনও কোনো কথোপকথন নেই।',
    'Loading...': 'লোড হচ্ছে...',
    'Loading jobs...': 'কাজের তালিকা লোড হচ্ছে...',
    'Find a way to make a difference': 'পরিবর্তনে অবদান রাখার উপায় খুঁজুন'
  };

  const protectedSelectors = [
    '.community-feed-card',
    '.chat-message-row',
    '#chatConversationsList',
    '#chatNearbyList',
    '[data-no-translate]',
    '#profileName',
    '#profileRole',
    '#profileEmail',
    '#settingsUserName',
    '#settingsUserEmail',
    '#myVolunteerCommitmentsList',
    '#availableHelpsList',
    '#jobsList',
    '#resourcesList',
    '#recentActivityList',
    '#blockedUsersList',
    '#notificationsList',
    '#adminIncomingRequestsBody',
    '#adminSystemAlertsList',
    '#adminPilotApplicationsList',
    '#adminModerationReportsList'
  ].join(',');

  const reverseTranslations = Object.fromEntries(
    Object.entries(translations).map(([english, bangla]) => [bangla, english])
  );
  const translatedAttributes = ['placeholder', 'aria-label', 'title', 'alt'];
  let language = 'en';

  function getSavedLanguage() {
    try {
      return localStorage.getItem('unityAidLanguage') === 'bn' ? 'bn' : 'en';
    } catch (error) {
      console.warn('Could not read the saved language preference.', error);
      return 'en';
    }
  }

  function saveLanguage(value) {
    try {
      localStorage.setItem('unityAidLanguage', value);
    } catch (error) {
      console.warn('Could not save the language preference.', error);
    }
  }

  function getDictionary() {
    return language === 'bn' ? translations : reverseTranslations;
  }

  function isProtected(node) {
    const parent = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    return Boolean(parent && parent.closest(protectedSelectors));
  }

  function translateTextNode(node) {
    if (isProtected(node)) return;
    const value = node.nodeValue || '';
    const trimmed = value.trim();
    const translation = getDictionary()[trimmed];
    if (!translation) return;

    const start = value.indexOf(trimmed);
    node.nodeValue = value.slice(0, start) + translation + value.slice(start + trimmed.length);
  }

  function translateElement(element) {
    if (!(element instanceof Element) || isProtected(element)) return;

    const elements = [element, ...element.querySelectorAll('*')];
    elements.forEach((currentElement) => {
      if (isProtected(currentElement)) return;
      if (currentElement.tagName === 'OPTION' && !currentElement.hasAttribute('value')) {
        currentElement.setAttribute('value', currentElement.value);
      }

      translatedAttributes.forEach((attribute) => {
        const currentValue = currentElement.getAttribute(attribute);
        const translation = currentValue && getDictionary()[currentValue.trim()];
        if (translation) currentElement.setAttribute(attribute, translation);
      });
    });

    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let textNode;
    while ((textNode = walker.nextNode())) translateTextNode(textNode);
  }

  function setLanguage(nextLanguage) {
    language = nextLanguage === 'bn' ? 'bn' : 'en';
    document.documentElement.lang = language;
    document.title = language === 'bn'
      ? 'ইউনিটি এইড - কমিউনিটি জরুরি সহায়তা প্ল্যাটফর্ম'
      : 'UNITY AID - Community Emergency Response Platform';
    translateElement(document.body);

    const toggle = document.getElementById('languageToggle');
    if (toggle) {
      toggle.textContent = language === 'bn' ? 'English' : 'বাংলা';
      toggle.setAttribute('aria-label', language === 'bn' ? 'Switch to English' : 'বাংলা ভাষায় পরিবর্তন করুন');
      toggle.setAttribute('title', language === 'bn' ? 'Switch to English' : 'বাংলা ভাষায় পরিবর্তন করুন');
    }

    saveLanguage(language);
    window.dispatchEvent(new CustomEvent('unityaid:languagechange', { detail: { language } }));
  }

  function initializeLanguage() {
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'characterData') {
          translateTextNode(mutation.target);
        } else if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.TEXT_NODE) translateTextNode(node);
            else if (node.nodeType === Node.ELEMENT_NODE) translateElement(node);
          });
        } else if (mutation.type === 'attributes') {
          const value = mutation.target.getAttribute(mutation.attributeName);
          const translation = value && getDictionary()[value.trim()];
          if (translation) mutation.target.setAttribute(mutation.attributeName, translation);
        }
      });
    });

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: translatedAttributes
    });

    document.getElementById('languageToggle')?.addEventListener('click', () => {
      setLanguage(language === 'en' ? 'bn' : 'en');
    });

    setLanguage(getSavedLanguage());
  }

  window.setUnityAidLanguage = setLanguage;
  window.getUnityAidLanguage = () => language;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeLanguage, { once: true });
  } else {
    initializeLanguage();
  }
})();
